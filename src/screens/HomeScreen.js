import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';
import Header from '../components/Header';
import Card from '../components/Card';
import Pill from '../components/Pill';
import { useToast } from '../components/ToastProvider';
import { getAllAttendanceLogs } from '../services/database';
import { strings } from '../utils/strings';

export default function HomeScreen() {
  const navigation = useNavigation();
  const { showToast } = useToast();
  const [stats, setStats] = useState({ todayVerified: 0, pendingSync: 0 });
  const [recentLogs, setRecentLogs] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const allLogs = await getAllAttendanceLogs('', 'All');
      const today = new Date().toISOString().split('T')[0];
      
      const todayVerified = allLogs.filter(l => l.verified_at && l.verified_at.startsWith(today)).length;
      const pendingSync = allLogs.filter(l => l.synced === 0).length;

      setStats({ todayVerified, pendingSync });
      setRecentLogs(allLogs.slice(0, 5)); // Last 5 entries
    } catch (e) {
      console.error('Failed to load home data:', e);
      showToast(strings.home.dataError, 'error');
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const getGreeting = () => {
    const currentHour = new Date().getHours();
    return currentHour < 12 ? strings.home.goodMorning : strings.home.goodEvening;
  };

  const ActionTile = ({ icon, label, onPress }) => (
    <TouchableOpacity style={styles.actionTileWrapper} activeOpacity={0.7} onPress={onPress}>
      <Card style={styles.actionTileCard}>
        <View style={styles.iconContainer}>
          <Feather name={icon} size={28} color={theme.colors.ink} />
        </View>
        <Text style={styles.actionTileLabel}>{label}</Text>
      </Card>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header 
        rightIcon="settings" 
        onRightPress={() => navigation.navigate('Settings')}
      />
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.greeting}>{getGreeting()}</Text>
          <Text style={styles.subline}>{strings.home.subline}</Text>
        </View>

        {/* Stat Cards */}
        <View style={styles.statsRow}>
          <Card style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.todayVerified}</Text>
            <Text style={styles.statLabel}>{strings.home.todayVerified}</Text>
          </Card>
          <Card style={styles.statCard}>
            <View style={styles.pendingHeader}>
              <Text style={styles.statNumber}>{stats.pendingSync}</Text>
              {stats.pendingSync > 0 && <Pill label="Pending" variant="amber" />}
            </View>
            <Text style={styles.statLabel}>{strings.home.pendingSync}</Text>
          </Card>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>{strings.home.quickActions}</Text>
        <View style={styles.actionGrid}>
          <ActionTile icon="user-plus" label={strings.home.actionEnroll} onPress={() => navigation.navigate('Enroll')} />
          <ActionTile icon="camera" label={strings.home.actionVerify} onPress={() => navigation.navigate('Verify')} />
          <ActionTile icon="file-text" label={strings.home.actionRecords} onPress={() => navigation.navigate('Records')} />
          <ActionTile icon="refresh-cw" label={strings.home.actionSync} onPress={() => navigation.navigate('Sync')} />
        </View>

        {/* Recent Activity */}
        <Text style={styles.sectionTitle}>{strings.home.recentActivity}</Text>
        <View style={styles.activityContainer}>
          {recentLogs.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>{strings.home.emptyActivity}</Text>
            </View>
          ) : (
            recentLogs.map((log) => {
              const timestamp = new Date(log.verified_at);
              const timeStr = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              return (
                <Card key={log.id} style={styles.activityRow}>
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityName}>{log.name || log.employee_id}</Text>
                    <Text style={styles.activityTime}>{timeStr}</Text>
                  </View>
                  <Pill 
                    label={log.synced === 1 ? 'Synced' : 'Pending'} 
                    variant={log.synced === 1 ? 'green' : 'neutral'} 
                  />
                </Card>
              );
            })
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvasWhite,
  },
  scrollContainer: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing['64'],
  },
  header: {
    marginBottom: theme.spacing.xl,
  },
  greeting: {
    fontFamily: 'Inter_500Medium',
    fontSize: 36,
    color: theme.colors.ink,
    letterSpacing: -1,
  },
  subline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 18,
    color: theme.colors.inkMute,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  statCard: {
    flex: 1,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
  },
  pendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statNumber: {
    fontFamily: 'Inter_500Medium',
    fontSize: 32,
    color: theme.colors.ink,
    marginBottom: 4,
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
  },
  sectionTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 18,
    color: theme.colors.ink,
    marginBottom: theme.spacing.md,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  actionTileWrapper: {
    width: '48%', // Approx 2 columns accounting for gap
  },
  actionTileCard: {
    padding: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    minHeight: 110,
  },
  iconContainer: {
    marginBottom: theme.spacing.sm,
  },
  actionTileLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  activityContainer: {
    gap: theme.spacing.sm,
  },
  emptyState: {
    paddingVertical: theme.spacing.xl,
  },
  emptyText: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    fontStyle: 'italic',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
  },
  activityInfo: {
    flexDirection: 'column',
    gap: 2,
  },
  activityName: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.ink,
  },
  activityTime: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
  }
});
