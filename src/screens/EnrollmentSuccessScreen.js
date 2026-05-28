import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';
import Button from '../components/Button';
import Pill from '../components/Pill';
import Card from '../components/Card';
import { strings } from '../utils/strings';

export default function EnrollmentSuccessScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { employee } = route.params || {};

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Feather name="check" size={48} color={theme.colors.canvasWhite} />
        </View>
        <Text style={styles.title}>{strings.enrollSuccess.successTitle}</Text>
        <Text style={styles.description}>
          {strings.enrollSuccess.successBody(employee?.name)}
        </Text>

        {/* Employee Details */}
        <View style={styles.avatarContainer}>
          <Image 
            source={{ uri: employee?.thumbnailUri }} 
            style={styles.avatar} 
            cachePolicy="memory-disk"
          />
        </View>

        <Text style={styles.nameText}>{employee?.name || "Employee Name"}</Text>
        <Text style={styles.idText}>{employee?.employeeId || "EMP-0000"}</Text>
        
        <View style={styles.pillContainer}>
          <Pill label="Enrolled" variant="green" />
        </View>

        {/* Metrics Card */}
        <Card style={styles.metricsCard}>
          <View style={styles.detailsList}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{strings.enrollSuccess.empId}</Text>
              <Text style={styles.detailValue}>{employee?.employeeId}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{strings.enrollSuccess.time}</Text>
              <Text style={styles.detailValue}>{timeStr}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{strings.enrollSuccess.confidence}</Text>
              <Pill label="High Match" variant="green" />
            </View>
          </View>
        </Card>
      </View>

      <View style={styles.footer}>
        <Button 
          label={strings.enrollSuccess.doneBtn} 
          variant="primary" 
          onPress={() => navigation.navigate('Home')} 
          style={styles.doneBtn}
        />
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
    paddingTop: theme.spacing['64'], // 64px padding for breathing room
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
  },
  avatarContainer: {
    width: 140,
    height: 140,
    borderRadius: theme.radius.full, // 9999px
    borderWidth: 3,
    borderColor: theme.colors.primaryEmerald,
    padding: 4, // Space between border and image
    marginBottom: theme.spacing.xl,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.canvasSoft,
  },
  nameText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  idText: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing.md,
  },
  pillContainer: {
    marginBottom: theme.spacing['32'],
  },
  metricsCard: {
    width: '100%',
    padding: theme.spacing.lg,
    marginBottom: 'auto', // Pushes buttons to the bottom
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing.sm,
  },
  metricValue: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.ink,
  },
  metricDivider: {
    width: 1,
    height: 32,
    backgroundColor: theme.colors.hairline,
  },
  actionsContainer: {
    flexDirection: 'row',
    width: '100%',
    gap: theme.spacing.md,
    paddingBottom: theme.spacing['32'],
  },
  actionButton: {
    flex: 1,
  }
});
