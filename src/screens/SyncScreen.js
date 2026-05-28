import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import { Feather } from '@expo/vector-icons';

import Header from '../components/Header';
import Card from '../components/Card';
import Pill from '../components/Pill';
import Button from '../components/Button';
import { theme } from '../utils/theme';
import { getAllAttendanceLogs, getPermanentFailedItems, resetPermanentFailure } from '../services/database';
import { runSync, executePurge } from '../services/syncService';

function timeSince(dateStr) {
  if (!dateStr) return 'Never';
  const seconds = Math.floor((new Date() - new Date(dateStr)) / 1000);
  let interval = seconds / 31536000;
  if (interval >= 1) return Math.floor(interval) + " years ago";
  interval = seconds / 2592000;
  if (interval >= 1) return Math.floor(interval) + " months ago";
  interval = seconds / 86400;
  if (interval >= 1) return Math.floor(interval) + " days ago";
  interval = seconds / 3600;
  if (interval >= 1) return Math.floor(interval) + " hours ago";
  interval = seconds / 60;
  if (interval >= 1) return Math.floor(interval) + " mins ago";
  if (seconds < 10) return "Just now";
  return Math.floor(seconds) + " secs ago";
}

export default function SyncScreen() {
  const [isOnline, setIsOnline] = useState(true);
  const [stats, setStats] = useState({ pending: 0, totalSynced: 0, lastSyncAt: null });
  const [logs, setLogs] = useState([]);
  const [failedItems, setFailedItems] = useState([]);

  const scrollViewRef = useRef(null);

  // Subscribe to network state
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected && state.isInternetReachable !== false);
    });
    return () => unsubscribe();
  }, []);

  const addLog = (message) => {
    const timestamp = new Date().toLocaleTimeString([], { hour12: false });
    // Append to bottom for better terminal-like feel, and auto-scroll
    setLogs(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  const loadData = useCallback(async () => {
    try {
      const allLogs = await getAllAttendanceLogs('', 'All');
      
      const pendingCount = allLogs.filter(l => l.synced === 0).length;
      const syncedLogs = allLogs.filter(l => l.synced === 1);
      
      let lastSync = null;
      if (syncedLogs.length > 0) {
        // Find the most recent sync attempt
        const maxTime = syncedLogs.reduce((max, log) => {
          if (!log.sync_attempted_at) return max;
          const t = new Date(log.sync_attempted_at).getTime();
          return t > max ? t : max;
        }, 0);
        if (maxTime > 0) {
          lastSync = new Date(maxTime).toISOString();
        }
      }

      setStats({
        pending: pendingCount,
        totalSynced: syncedLogs.length,
        lastSyncAt: lastSync
      });
      
      const permanentFailures = await getPermanentFailedItems();
      setFailedItems(permanentFailures || []);

      if (logs.length === 0) {
        addLog(`System initialized. Pending: ${pendingCount}`);
      }
    } catch (e) {
      console.error('Failed to load stats:', e);
      addLog(`ERROR: Failed to read local database`);
    }
  }, [logs.length]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleSync = async () => {
    const { success, failed } = await runSync(addLog);
    // Reload stats after sync completes
    await loadData();
  };

  const handlePurge = () => {
    Alert.alert(
      "Confirm Purge",
      "This will permanently delete all synced records from the local database. Pending records will be kept. Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Purge", 
          style: "destructive",
          onPress: async () => {
            await executePurge(addLog);
            await loadData();
          }
        }
      ]
    );
  };

  const handleManualRetry = async (itemId) => {
    // Reset the retry_count and status back to pending, then run sync
    await resetPermanentFailure(itemId);
    addLog(`Manually queued failed batch #${itemId} for retry.`);
    await handleSync();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      
      {/* Connectivity Banner */}
      <View style={[styles.banner, isOnline ? styles.bannerOnline : styles.bannerOffline]}>
        <Feather name={isOnline ? 'wifi' : 'wifi-off'} size={16} color={isOnline ? theme.colors.ink : theme.colors.canvasWhite} />
        <Text style={[styles.bannerText, isOnline ? styles.bannerTextOnline : styles.bannerTextOffline]}>
          {isOnline ? "Online — Ready to Sync" : "Offline — Sync unavailable"}
        </Text>
      </View>

      <View style={styles.container}>
        <Text style={styles.sectionHeader}>Sync Records</Text>

        {/* Stats Row */}
        <Card style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.pending}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.totalSynced}</Text>
              <Text style={styles.statLabel}>Total Synced</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { fontSize: 16 }]}>{timeSince(stats.lastSyncAt)}</Text>
              <Text style={styles.statLabel}>Last Sync</Text>
            </View>
          </View>
        </Card>

        <View style={styles.actionRow}>
          <Button 
            label="Sync Now" 
            variant="primary" 
            onPress={handleSync}
            disabled={!isOnline || stats.pending === 0}
            style={styles.syncButton}
          />
          <Button 
            label="Purge Synced" 
            variant="outline" 
            onPress={handlePurge}
            disabled={stats.totalSynced === 0}
            style={styles.purgeButton}
          />
        </View>

        {/* Failed Items List */}
        {failedItems.length > 0 && (
          <View style={styles.failuresContainer}>
            <Text style={styles.failureHeader}>Permanent Failures</Text>
            {failedItems.map((item) => (
              <Card key={item.id} style={styles.failureCard}>
                <View style={styles.failureInfo}>
                  <Text style={styles.failureId}>Failed Batch #{item.id}</Text>
                  <Pill label="Error" variant="red" />
                </View>
                <Button 
                  label="Retry" 
                  variant="outline" 
                  onPress={() => handleManualRetry(item.id)} 
                />
              </Card>
            ))}
          </View>
        )}

        {/* Terminal Logger */}
        <Text style={styles.logHeader}>Sync Logs</Text>
        <Card style={styles.terminalCard}>
          <ScrollView 
            ref={scrollViewRef}
            contentContainerStyle={styles.terminalScroll} 
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          >
            {logs.map((logStr, i) => (
              <Text key={i} style={styles.terminalText}>{logStr}</Text>
            ))}
          </ScrollView>
        </Card>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvasWhite,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  bannerOnline: {
    backgroundColor: theme.colors.primaryEmerald,
  },
  bannerOffline: {
    backgroundColor: theme.colors.canvasNight,
  },
  bannerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
  },
  bannerTextOnline: {
    color: theme.colors.ink,
  },
  bannerTextOffline: {
    color: theme.colors.canvasWhite,
  },
  container: {
    flex: 1,
    paddingTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: theme.spacing['64'],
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
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontFamily: 'Inter_500Medium',
    fontSize: 22,
    color: theme.colors.ink,
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: theme.colors.hairline,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  syncButton: {
    flex: 2,
  },
  purgeButton: {
    flex: 1,
  },
  failuresContainer: {
    marginBottom: theme.spacing.xl,
  },
  failureHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.danger,
    marginBottom: theme.spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  failureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.canvasWhite,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder, // light red border
  },
  failureInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  failureId: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.ink,
  },
  logHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  terminalCard: {
    flex: 1,
    backgroundColor: theme.colors.canvasNight,
    borderWidth: 0,
    padding: theme.spacing.md,
  },
  terminalScroll: {
    flexGrow: 1,
  },
  terminalText: {
    fontFamily: 'Courier',
    fontSize: 14,
    color: theme.colors.canvasWhite,
    lineHeight: 22,
    marginBottom: 4,
  }
});
