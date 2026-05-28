import React, { useEffect, useState, useRef } from 'react';
import { View, ActivityIndicator, StatusBar, Alert, Text, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Font from 'expo-font';
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter';
import { Feather } from '@expo/vector-icons';
import { theme } from './src/utils/theme';
import Header from './src/components/Header';
import { strings } from './src/utils/strings';

import { initDatabase } from './src/services/database';

import HomeScreen from './src/screens/HomeScreen';
import EnrollScreen from './src/screens/EnrollScreen';
import VerifyScreen from './src/screens/VerifyScreen';
import VerificationResultScreen from './src/screens/VerificationResultScreen';
import EnrollmentSuccessScreen from './src/screens/EnrollmentSuccessScreen';
import RecordsScreen from './src/screens/RecordsScreen';
import RecordDetailScreen from './src/screens/RecordDetailScreen';
import SyncScreen from './src/screens/SyncScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import NetInfo from '@react-native-community/netinfo';
import { runSync } from './src/services/syncService';
import { MMKV } from 'react-native-mmkv';
import * as LocalAuthentication from 'expo-local-authentication';
import Button from './src/components/Button';
import { ToastProvider, globalToastRef } from './src/components/ToastProvider';

const storage = new MMKV();
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const AppTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: theme.colors.canvasWhite,
    text: theme.colors.ink,
    primary: theme.colors.ink,
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        header: () => <Header />,
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Enroll') iconName = 'user-plus';
          else if (route.name === 'Records') iconName = 'file-text';
          else if (route.name === 'Sync') iconName = 'refresh-cw';
          return <Feather name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: theme.colors.primaryEmerald,
        tabBarInactiveTintColor: theme.colors.inkMute,
        tabBarStyle: {
          backgroundColor: theme.colors.canvasWhite,
          borderTopWidth: 1,
          borderTopColor: theme.colors.hairline,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: {
          fontFamily: 'Inter_500Medium',
          fontSize: 12,
        },
        sceneStyle: { backgroundColor: theme.colors.canvasWhite },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Enroll" component={EnrollScreen} />
      <Tab.Screen name="Records" component={RecordsScreen} />
      <Tab.Screen name="Sync" component={SyncScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [appIsReady, setAppIsReady] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [initialRoute, setInitialRoute] = useState('MainTabs');
  const [isDemoMode, setIsDemoMode] = useState(storage.getBoolean('DEMO_MODE') || false);
  const isOnlineRef = useRef(null);

  useEffect(() => {
    const listener = storage.addOnValueChangedListener((key) => {
      if (key === 'DEMO_MODE') {
        setIsDemoMode(storage.getBoolean('DEMO_MODE') || false);
      }
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    async function prepareApp() {
      try {
        await Font.loadAsync({
          Inter_400Regular,
          Inter_500Medium,
        });
        await initDatabase(); // Initialize SQLite tables
        
        const hasOnboarded = storage.getBoolean('HAS_ONBOARDED');
        if (!hasOnboarded) {
          setInitialRoute('Onboarding');
        }
      } catch (e) {
        console.warn('Error during app initialization:', e);
      } finally {
        setAppIsReady(true);
      }
    }
    prepareApp();
  }, []);

  // Global Background Sync Listener
  useEffect(() => {
    if (!appIsReady) return;

    const unsubscribe = NetInfo.addEventListener(state => {
      const isCurrentlyOnline = state.isConnected && state.isInternetReachable !== false;
      
      // If transitioned from offline to online
      if (isOnlineRef.current === false && isCurrentlyOnline) {
        console.log('[Background Sync] Device came online. Triggering sync in 5s...');
        
        setTimeout(async () => {
          try {
            // Null logger for background sync to not clutter anything
            const { success } = await runSync(() => {});
            if (success > 0) {
              globalToastRef.current?.showToast(strings.app.bgSyncSuccess(success), 'success');
            }
          } catch (e) {
            console.warn('[Background Sync] Failed', e);
          }
        }, 5000);
      }
      
      isOnlineRef.current = isCurrentlyOnline;
    });

    return () => unsubscribe();
  }, [appIsReady, isUnlocked]);

  const handleAuthentication = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        // Fallback if device has no biometric or PIN configured
        setIsUnlocked(true);
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: strings.app.unlockPrompt,
        fallbackLabel: strings.app.unlockFallback,
      });

      if (result.success) {
        setIsUnlocked(true);
      }
    } catch (error) {
      console.error('Authentication Error:', error);
    }
  };

  useEffect(() => {
    if (appIsReady) {
      const requireAuth = storage.getBoolean('REQUIRE_AUTH') || false;
      if (requireAuth) {
        handleAuthentication();
      } else {
        setIsUnlocked(true);
      }
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.canvasWhite }}>
        <ActivityIndicator size="large" color={theme.colors.ink} />
      </View>
    );
  }

  if (!isUnlocked) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.canvasNight, padding: 32 }}>
        <StatusBar barStyle="light-content" backgroundColor={theme.colors.canvasNight} />
        <Feather name="lock" size={64} color={theme.colors.canvasWhite} style={{ marginBottom: 24 }} />
        <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 24, color: theme.colors.canvasWhite, marginBottom: 8 }}>{strings.app.lockedHeader}</Text>
        <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 16, color: theme.colors.inkMute, textAlign: 'center', marginBottom: 32 }}>
          {strings.app.lockedBody}
        </Text>
        <Button label={strings.app.unlockBtn} variant="primary" onPress={handleAuthentication} style={{ width: '100%' }} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ToastProvider>
        {isDemoMode && (
          <View style={{ backgroundColor: theme.colors.amber, paddingVertical: 4, alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
            <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: '#ffffff', letterSpacing: 1, textTransform: 'uppercase' }}>Demo Mode Active</Text>
          </View>
        )}
        <NavigationContainer theme={AppTheme}>
          <StatusBar barStyle={isDemoMode ? "light-content" : "dark-content"} backgroundColor={isDemoMode ? "#f59e0b" : theme.colors.canvasWhite} />
          <Stack.Navigator 
            initialRouteName={initialRoute}
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.canvasWhite } }}
          >
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Verify" component={VerifyScreen} options={{ headerShown: true, header: () => <Header /> }} />
            <Stack.Screen name="VerificationResult" component={VerificationResultScreen} options={{ headerShown: false }} />
            <Stack.Screen name="RecordDetail" component={RecordDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="EnrollmentSuccess" component={EnrollmentSuccessScreen} options={{ headerShown: true, header: () => <Header /> }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />
          </Stack.Navigator>
        </NavigationContainer>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
