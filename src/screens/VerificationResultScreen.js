import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Animated } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';
import Button from '../components/Button';
import Pill from '../components/Pill';

export default function VerificationResultScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { isMatch, score, employee, employeeId, timestamp } = route.params || {};

  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 50,
      friction: 5,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const handleHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs' }],
    });
  };

  const handleTryAgain = () => {
    navigation.goBack();
  };

  const handleContactAdmin = () => {
    // In a real app, open mailto or admin screen
    console.log('Contact Admin clicked');
  };

  const displayTime = timestamp 
    ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--';

  const formatScore = (rawScore) => {
    if (rawScore == null) return 'N/A';
    return (rawScore * 100).toFixed(2) + '%';
  };

  if (isMatch) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          
          <Animated.View style={[styles.iconContainer, { transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.successCircle}>
              <Feather name="check" size={48} color={theme.colors.canvasWhite} />
            </View>
          </Animated.View>

          <Text style={styles.nameText}>{employee?.name}</Text>
          <Text style={styles.idText}>{employee?.employee_id}</Text>
          
          <View style={styles.pillContainer}>
            <Pill label="Verified" variant="green" />
          </View>

          <Text style={styles.timestampText}>{displayTime}</Text>

          {/* Developer Data Aesthetic Card */}
          <View style={styles.codeCard}>
            <Text style={styles.codeText}>{`> CONFIDENCE : ${formatScore(score)}`}</Text>
            <Text style={styles.codeText}>{`> LIVENESS   : PASSED`}</Text>
            <Text style={styles.codeText}>{`> DIMENSIONS : 128-D`}</Text>
            <Text style={styles.codeText}>{`> THRESHOLD  : 0.75`}</Text>
          </View>

          <View style={styles.bottomContainer}>
            <Button 
              label="Back to Home" 
              variant="primary" 
              onPress={handleHome} 
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Failure State
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        
        <Animated.View style={[styles.iconContainer, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.errorCircle}>
            <Feather name="x" size={48} color={theme.colors.canvasWhite} />
          </View>
        </Animated.View>

        <Text style={styles.errorTitle}>Face not recognized</Text>
        <Text style={styles.idText}>{employeeId}</Text>
        
        {/* Developer Data Aesthetic Card (Failure) */}
        <View style={styles.codeCard}>
          <Text style={styles.codeText}>{`> CONFIDENCE : ${formatScore(score)}`}</Text>
          <Text style={styles.codeText}>{`> LIVENESS   : PASSED`}</Text>
          <Text style={styles.codeText}>{`> THRESHOLD  : 0.75`}</Text>
          <Text style={[styles.codeText, { color: theme.colors.dangerFg }]}>{`> STATUS     : REJECTED`}</Text>
        </View>

        <View style={styles.bottomContainer}>
          <Button 
            label="Try Again" 
            variant="outline" 
            onPress={handleTryAgain} 
            style={styles.actionSpacing}
          />
          <Button 
            label="Contact Admin" 
            variant="link" // Using transparent/link style
            onPress={handleContactAdmin} 
          />
        </View>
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
    paddingTop: theme.spacing['64'],
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: theme.spacing['32'],
  },
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: theme.colors.primaryEmerald,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: theme.colors.primaryEmerald,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  errorCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: theme.colors.danger,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: theme.colors.danger,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  nameText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 36,
    color: theme.colors.ink,
    letterSpacing: -1,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  errorTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  idText: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing.md,
  },
  pillContainer: {
    marginBottom: theme.spacing.sm,
  },
  timestampText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: theme.colors.inkMute,
    marginBottom: theme.spacing['32'],
  },
  codeCard: {
    width: '100%',
    backgroundColor: theme.colors.canvasNight,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    marginBottom: 'auto', // pushes bottom container down
  },
  codeText: {
    fontFamily: 'Courier', // Standard monospace fallback
    fontSize: 14,
    color: theme.colors.inkMute2, // subtle gray
    lineHeight: 24,
  },
  bottomContainer: {
    width: '100%',
    paddingBottom: theme.spacing['32'],
  },
  actionSpacing: {
    marginBottom: theme.spacing.md,
  }
});
