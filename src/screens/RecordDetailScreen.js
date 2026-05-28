import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';

import Header from '../components/Header';
import Card from '../components/Card';
import Pill from '../components/Pill';
import Button from '../components/Button';
import { theme } from '../utils/theme';

export default function RecordDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { record } = route.params || {};

  if (!record) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header />
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>No record data found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const handleRetry = () => {
    // In a real implementation, this would queue the item for background sync
    console.log('Queuing for retry:', record.id);
  };

  const confidencePct = record.confidence_score 
    ? (record.confidence_score * 100).toFixed(2) + '%' 
    : 'N/A';
    
  const timestamp = new Date(record.verified_at).toLocaleString();
  const syncAttempt = record.sync_attempted_at 
    ? new Date(record.sync_attempted_at).toLocaleString() 
    : 'Never';

  const DataRow = ({ label, value, monospace }) => (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={[styles.dataValue, monospace && styles.monospaceText]}>{value}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header 
        leftIcon="arrow-left" 
        onLeftPress={() => navigation.goBack()} 
      />
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        <View style={styles.profileSection}>
          {record.thumbnail_uri ? (
            <Image 
              source={{ uri: record.thumbnail_uri }} 
              style={styles.avatar} 
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Feather name="user" size={40} color={theme.colors.inkMute} />
            </View>
          )}
          <Text style={styles.nameHeader}>{record.name || 'Unknown Employee'}</Text>
          <Text style={styles.idSubheader}>{record.employee_id}</Text>
        </View>

        <Text style={styles.sectionHeader}>Telemetry Data</Text>

        <Card style={styles.darkCard}>
          <DataRow label="Log ID" value={`#${record.id}`} monospace />
          <DataRow label="Verified At" value={timestamp} />
          <DataRow label="Liveness Passed" value={record.liveness_passed ? 'TRUE' : 'FALSE'} monospace />
          <DataRow label="Confidence" value={confidencePct} monospace />
          <DataRow label="Device ID" value={record.device_id || 'Unknown'} monospace />
          <DataRow 
            label="Location (GPS)" 
            value={record.location_lat ? `${record.location_lat.toFixed(6)}, ${record.location_long.toFixed(6)}` : 'NULL'} 
            monospace 
          />
          <DataRow label="Sync Status" value={record.synced === 1 ? 'SUCCESS' : 'PENDING'} monospace />
          <DataRow label="Last Sync Attempt" value={syncAttempt} />
        </Card>

        <View style={styles.bottomSection}>
          {record.synced === 1 ? (
            <View style={styles.syncedContainer}>
              <Pill label="Synced to Cloud" variant="green" />
            </View>
          ) : (
            <Button 
              label="Mark for Retry" 
              variant="outline" 
              onPress={handleRetry} 
            />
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
  },
  scrollContainer: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing['64'],
  },
  profileSection: {
    alignItems: 'center',
    marginBottom: theme.spacing['32'],
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.canvasSoft,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.canvasSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
  },
  nameHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: 4,
    textAlign: 'center',
  },
  idSubheader: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    textAlign: 'center',
  },
  sectionHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 18,
    color: theme.colors.ink,
    marginBottom: theme.spacing.md,
  },
  darkCard: {
    backgroundColor: theme.colors.canvasNight,
    borderWidth: 0,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.xl,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    paddingVertical: theme.spacing.md,
  },
  dataLabel: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    flex: 1,
  },
  dataValue: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: theme.colors.canvasWhite,
    flex: 1.5,
    textAlign: 'right',
  },
  monospaceText: {
    fontFamily: 'Courier',
    color: theme.colors.inkMute2,
  },
  bottomSection: {
    marginTop: theme.spacing.md,
  },
  syncedContainer: {
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
  }
});
