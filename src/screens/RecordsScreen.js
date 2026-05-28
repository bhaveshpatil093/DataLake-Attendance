import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, SafeAreaView, ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';

import Header from '../components/Header';
import TextInput from '../components/TextInput';
import Card from '../components/Card';
import Pill from '../components/Pill';
import { useToast } from '../components/ToastProvider';
import { theme } from '../utils/theme';
import { getAllAttendanceLogs } from '../services/database';

// Memoized Row Component to prevent re-renders
const RecordRow = React.memo(({ log, onPress }) => {
  const timestamp = new Date(log.verified_at);
  const dateStr = timestamp.toLocaleDateString();
  const timeStr = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isSynced = log.synced === 1;

  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
      <Card style={styles.rowCard}>
        <View style={styles.rowInfo}>
          <Text style={styles.rowName}>{log.name || log.employee_id}</Text>
          <Text style={styles.rowTime}>{`${dateStr} • ${timeStr}`}</Text>
        </View>
        <View style={styles.rowStatus}>
          <Pill 
            label={isSynced ? 'Synced' : 'Pending'} 
            variant={isSynced ? 'green' : 'neutral'} 
          />
        </View>
      </Card>
    </TouchableOpacity>
  );
});

export default function RecordsScreen() {
  const navigation = useNavigation();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const filters = ['All', 'Today', 'This Week', 'Pending Sync', 'Verified'];

  // Computed Stats (computed against the fetched list, which might be filtered by search)
  // To keep accurate global stats, we would ideally fetch them separately, 
  // but for now, we'll compute from the current list or keep global stats.
  // Actually, we should fetch global stats regardless of search, so let's separate the global state.
  const [globalStats, setGlobalStats] = useState({ today: 0, verified: 0, pending: 0 });

  const loadData = useCallback(async (query, filter) => {
    setIsLoading(true);
    try {
      // Fetch full list for stats (always unfiltered by query/filter for accurate global stats)
      const allLogs = await getAllAttendanceLogs('', 'All');
      
      const today = new Date().toISOString().split('T')[0];
      setGlobalStats({
        today: allLogs.filter(l => l.verified_at && l.verified_at.startsWith(today)).length,
        verified: allLogs.length,
        pending: allLogs.filter(l => l.synced === 0).length,
      });

      const filteredLogs = await getAllAttendanceLogs(query, filter);
      setLogs(filteredLogs);
    } catch (e) {
      console.error('Failed to load logs:', e);
      showToast('Failed to load attendance records.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      loadData(searchQuery, activeFilter);
    }, [loadData, searchQuery, activeFilter])
  );

  // Debounce search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadData(searchQuery, activeFilter);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, activeFilter, loadData]);

  const renderItem = useCallback(({ item }) => (
    <RecordRow 
      log={item} 
      onPress={() => navigation.navigate('RecordDetail', { record: item })} 
    />
  ), [navigation]);

  const getItemLayout = useCallback((data, index) => (
    { length: 76, offset: 76 * index, index } // 76px is approx card height + margin
  ), []);

  const renderEmptyState = () => {
    if (isLoading) return null;
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Feather name="folder" size={32} color={theme.colors.inkMute} />
        </View>
        <Text style={styles.emptyText}>No records found.</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      <View style={styles.container}>
        <Text style={styles.sectionHeader}>Attendance Records</Text>

        {/* Stats Row */}
        <Card style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{globalStats.today}</Text>
              <Text style={styles.statLabel}>Today</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{globalStats.verified}</Text>
              <Text style={styles.statLabel}>Verified</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{globalStats.pending}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
          </View>
        </Card>

        {/* Search */}
        <View style={styles.searchContainer}>
          <TextInput
            placeholder="Search by name or ID"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Chips */}
        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {filters.map(filter => {
              const isActive = activeFilter === filter;
              return (
                <TouchableOpacity 
                  key={filter} 
                  onPress={() => setActiveFilter(filter)}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                    {filter}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* List */}
        {isLoading && logs.length === 0 ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={theme.colors.ink} />
          </View>
        ) : (
          <FlatList
            data={logs}
            keyExtractor={item => item.id.toString()}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            getItemLayout={getItemLayout}
            windowSize={5}
            maxToRenderPerBatch={10}
            initialNumToRender={15}
            removeClippedSubviews={true}
            ListEmptyComponent={renderEmptyState}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvasWhite,
  },
  container: {
    flex: 1,
    paddingTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.xl,
  },
  sectionHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: theme.spacing.xl,
  },
  statsCard: {
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    backgroundColor: theme.colors.canvasWhite,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontFamily: 'Inter_500Medium',
    fontSize: 22,
    color: theme.colors.ink,
    marginBottom: 4,
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: theme.colors.hairline,
  },
  searchContainer: {
    marginBottom: theme.spacing.md,
  },
  filterContainer: {
    marginBottom: theme.spacing.md,
  },
  filterScroll: {
    gap: theme.spacing.sm,
    paddingRight: theme.spacing.xl, // For breathing room at end of scroll
  },
  filterChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.canvasSoft,
  },
  filterChipActive: {
    backgroundColor: theme.colors.primaryEmerald,
  },
  filterText: {
    ...theme.typography.caption,
    fontFamily: 'Inter_500Medium',
    color: theme.colors.inkMute,
  },
  filterTextActive: {
    color: theme.colors.ink,
  },
  listContent: {
    paddingBottom: theme.spacing['64'],
    flexGrow: 1,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.canvasWhite,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    borderRadius: theme.radius.lg, // 12px
  },
  rowInfo: {
    flex: 1,
  },
  rowName: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.ink,
    marginBottom: 2,
  },
  rowTime: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: theme.colors.inkMute,
  },
  rowStatus: {
    marginLeft: theme.spacing.md,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: theme.spacing['64'],
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.canvasSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
  },
});
