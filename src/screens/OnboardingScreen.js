import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Dimensions, Linking, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { Camera, useCameraPermission } from 'react-native-vision-camera';
import * as Location from 'expo-location';
import { createMMKV } from 'react-native-mmkv';

import { theme } from '../utils/theme';
import { strings } from '../utils/strings';
import Button from '../components/Button';

const storage = createMMKV();
const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    title: strings.onboarding.slide1Title,
    description: strings.onboarding.slide1Body,
    icon: 'user-plus'
  },
  {
    id: '2',
    title: strings.onboarding.slide2Title,
    description: strings.onboarding.slide2Body,
    icon: 'camera'
  },
  {
    id: '3',
    title: strings.onboarding.slide3Title,
    description: strings.onboarding.slide3Body,
    icon: 'cloud-off'
  }
];

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [permissionError, setPermissionError] = useState(false);
  const { requestPermission: requestCameraPermission } = useCameraPermission();
  const scrollRef = useRef(null);

  const handleScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const currentIndex = Math.round(x / width);
    if (currentIndex !== activeIndex) {
      setActiveIndex(currentIndex);
    }
  };

  const completeOnboarding = () => {
    storage.set('HAS_ONBOARDED', true);
    navigation.replace('MainTabs');
  };

  const handlePermissions = async () => {
    try {
      const isCameraGranted = await requestCameraPermission();
      const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
      
      if (!isCameraGranted) {
        Alert.alert(strings.onboarding.cameraPermTitle, strings.onboarding.cameraPermBody, [{ text: strings.common.ok }]);
        setPermissionError(true);
        return;
      }
      
      if (locationStatus !== 'granted') {
        Alert.alert(strings.onboarding.locationPermTitle, strings.onboarding.locationPermBody, [{ text: strings.common.ok }]);
        setPermissionError(true);
        return;
      }

      completeOnboarding();
    } catch (e) {
      console.warn('Permission error:', e);
      setPermissionError(true);
    }
  };

  if (permissionError) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorContainer}>
          <Feather name="alert-triangle" size={64} color="#e11d48" style={styles.errorIcon} />
          <Text style={styles.errorTitle}>Permissions Required</Text>
          <Text style={styles.errorDesc}>
            DataLake Attendance requires Camera access for face scanning and Location access to log attendance coordinates. 
            Please enable them in your device Settings to continue.
          </Text>
          <Button 
            label="Open Settings" 
            variant="primary" 
            onPress={() => Linking.openSettings()}
            style={styles.settingsBtn}
          />
          <Button 
            label={strings.common.tryAgain} 
            variant="outline" 
            onPress={handlePermissions}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {SLIDES.map((slide) => (
          <View key={slide.id} style={styles.slide}>
            
            {/* Wireframe Illustration */}
            <View style={styles.illustrationContainer}>
              <View style={styles.wireframeFrame}>
                <View style={styles.wireframeCornerTL} />
                <View style={styles.wireframeCornerTR} />
                <View style={styles.wireframeCornerBL} />
                <View style={styles.wireframeCornerBR} />
                <View style={styles.iconCircle}>
                  <Feather name={slide.icon} size={48} color={theme.colors.primaryEmerald} />
                </View>
              </View>
            </View>

            {/* Text Content */}
            <View style={styles.textContainer}>
              <Text style={styles.title}>{slide.title}</Text>
              <Text style={styles.description}>{slide.description}</Text>
            </View>
            
          </View>
        ))}
      </ScrollView>

      {/* Footer Controls */}
      <View style={styles.footer}>
        {activeIndex === SLIDES.length - 1 ? (
          <Button 
            label={strings.onboarding.getStarted} 
            variant="primary"
            onPress={handlePermissions}
            style={styles.getStartedBtn}
          />
        ) : (
          <View style={styles.indicators}>
            {SLIDES.map((_, i) => {
              const isActive = i === activeIndex;
              return (
                <View 
                  key={i} 
                  style={[
                    styles.dot, 
                    isActive ? styles.dotActive : styles.dotInactive
                  ]} 
                />
              );
            })}
          </View>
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
  slide: {
    width,
    paddingTop: 64,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
  },
  illustrationContainer: {
    height: 250,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing['32'],
  },
  wireframeFrame: {
    width: 200,
    height: 200,
    borderWidth: 2,
    borderColor: theme.colors.hairline,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    backgroundColor: theme.colors.canvasSoft,
  },
  wireframeCornerTL: { position: 'absolute', top: -2, left: -2, width: 24, height: 24, borderTopWidth: 4, borderLeftWidth: 4, borderColor: theme.colors.primaryEmerald, borderTopLeftRadius: 24 },
  wireframeCornerTR: { position: 'absolute', top: -2, right: -2, width: 24, height: 24, borderTopWidth: 4, borderRightWidth: 4, borderColor: theme.colors.primaryEmerald, borderTopRightRadius: 24 },
  wireframeCornerBL: { position: 'absolute', bottom: -2, left: -2, width: 24, height: 24, borderBottomWidth: 4, borderLeftWidth: 4, borderColor: theme.colors.primaryEmerald, borderBottomLeftRadius: 24 },
  wireframeCornerBR: { position: 'absolute', bottom: -2, right: -2, width: 24, height: 24, borderBottomWidth: 4, borderRightWidth: 4, borderColor: theme.colors.primaryEmerald, borderBottomRightRadius: 24 },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.canvasWhite,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.hairline,
  },
  textContainer: {
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Inter_500Medium',
    fontSize: 36,
    color: theme.colors.ink,
    letterSpacing: -1,
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.inkMute,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: theme.spacing.lg,
  },
  footer: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing['64'],
    justifyContent: 'center',
    alignItems: 'center',
    height: 120, // fixed height to prevent jumping
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 16,
    backgroundColor: theme.colors.primaryEmerald,
  },
  dotInactive: {
    width: 8,
    backgroundColor: theme.colors.hairline,
  },
  getStartedBtn: {
    width: '100%',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorIcon: {
    marginBottom: theme.spacing.lg,
  },
  errorTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  errorDesc: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  settingsBtn: {
    width: '100%',
    marginBottom: theme.spacing.md,
  }
});
