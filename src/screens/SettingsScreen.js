import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TextInput, Switch, Alert, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { createMMKV } from 'react-native-mmkv';
import Constants from 'expo-constants';

import { theme } from '../utils/theme';
import Header from '../components/Header';
import Button from '../components/Button';
import Pill from '../components/Pill';
import { useToast } from '../components/ToastProvider';
import { wipeAllData } from '../services/database';
import { strings } from '../utils/strings';
import { SecureStorage } from '../utils/config';

const storage = createMMKV();

export default function SettingsScreen() {
  const navigation = useNavigation();
  const { showToast } = useToast();
  
  const [endpoint, setEndpoint] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [requireAuth, setRequireAuth] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    setEndpoint(storage.getString('SYNC_ENDPOINT') || 'https://httpbin.org/post');
    setRequireAuth(storage.getBoolean('REQUIRE_AUTH') || false);
    setIsDemoMode(storage.getBoolean('DEMO_MODE') || false);
    
    // Load Token from SecureStore
    (async () => {
      const storedToken = await SecureStorage.getToken();
      if (storedToken) setToken(storedToken);
    })();
  }, []);

  const handleSaveEndpoint = (val) => {
    setEndpoint(val);
    storage.set('SYNC_ENDPOINT', val);
  };

  const handleSaveToken = async (val) => {
    setToken(val);
    await SecureStorage.setToken(val);
  };

  const handleToggleAuth = (val) => {
    setRequireAuth(val);
    storage.set('REQUIRE_AUTH', val);
  };

  const handleToggleDemo = (val) => {
    setIsDemoMode(val);
    storage.set('DEMO_MODE', val);
  };

  const handleTestConnection = async () => {
    setTestResult(null);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ test: true })
      });
      if (res.ok) {
        setTestResult('success');
      } else {
        setTestResult('failed');
        showToast(strings.settings.toastTestFailedError, 'error');
      }
    } catch (e) {
      setTestResult('failed');
      showToast(strings.settings.toastTestFailedNetwork, 'error');
    }
  };

  const handleClearData = () => {
    Alert.alert(
      strings.settings.clearConfirmTitle,
      strings.settings.clearConfirmBody,
      [
        { text: strings.common.cancel, style: 'cancel' },
        { 
          text: strings.settings.clearData, 
          style: 'destructive',
          onPress: async () => {
            try {
              await wipeAllData();
              showToast(strings.settings.toastClearSuccess, 'success');
            } catch (e) {
              showToast(strings.common.error + ': ' + e.message, 'error');
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title={strings.settings.header} showBack />
      
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* Sync Configuration Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{strings.settings.syncConfig}</Text>
          
          <Text style={styles.label}>{strings.settings.endpointLabel}</Text>
          <TextInput
            style={styles.input}
            placeholder={strings.settings.endpointPlaceholder}
            value={endpoint}
            onChangeText={handleSaveEndpoint}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <Text style={styles.label}>{strings.settings.tokenLabel}</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              placeholder={strings.settings.tokenPlaceholder}
              value={token}
              onChangeText={handleSaveToken}
              secureTextEntry={!showToken}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity onPress={() => setShowToken(!showToken)} style={styles.eyeBtn}>
              <Feather name={showToken ? 'eye-off' : 'eye'} size={20} color={theme.colors.inkMute} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.testRow}>
            <Button 
              label={strings.settings.testConnection} 
              variant="outline" 
              onPress={handleTestConnection}
            />
            {testResult === 'success' && <Pill label={strings.settings.testSuccess} variant="green" />}
            {testResult === 'failed' && <Pill label={strings.settings.testFailed} variant="red" />}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{strings.settings.security}</Text>
          
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{strings.settings.requireAuth}</Text>
            <Switch
              trackColor={{ false: theme.colors.hairline, true: theme.colors.primaryEmerald }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.colors.hairline}
              onValueChange={handleToggleAuth}
              value={requireAuth}
            />
          </View>

          <TouchableOpacity onPress={handleClearData} style={styles.dangerRow}>
            <Feather name="trash-2" size={16} color="#e11d48" />
            <Text style={styles.dangerText}>{strings.settings.clearData}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        {/* Developer Utilities Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{strings.settings.developer}</Text>
          
          <View style={styles.switchRow}>
            <View>
              <Text style={styles.switchLabel}>{strings.settings.demoMode}</Text>
              <Text style={styles.label}>{strings.settings.demoModeDesc}</Text>
            </View>
            <Switch
              trackColor={{ false: theme.colors.hairline, true: theme.colors.amber }} // amber-500
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.colors.hairline}
              onValueChange={handleToggleDemo}
              value={isDemoMode}
            />
          </View>
        </View>

        <View style={styles.divider} />

        {/* About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{strings.settings.about}</Text>
          
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>{strings.settings.version}</Text>
            <Text style={styles.aboutValue}>{Constants.expoConfig?.version || '1.0.0'}</Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>{strings.settings.build}</Text>
            <Text style={styles.aboutValue}>{Constants.expoConfig?.ios?.buildNumber || '1'}</Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>{strings.settings.tflite}</Text>
            <Text style={styles.aboutValue}>MobileFaceNet (v2)</Text>
          </View>
          
          <TouchableOpacity style={styles.linkRow}>
            <Text style={styles.linkText}>{strings.settings.licenses}</Text>
            <Feather name="external-link" size={14} color={theme.colors.inkMute} />
          </TouchableOpacity>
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
  scrollContent: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing['64'],
  },
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: theme.colors.inkMute,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: theme.spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.hairline,
    marginVertical: theme.spacing.xl,
  },
  label: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.ink,
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.canvasSoft,
  },
  passwordContainer: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 48,
  },
  eyeBtn: {
    position: 'absolute',
    right: 0,
    height: 48,
    width: 48,
    justifyContent: 'center',
    alignItems: 'center',
    top: 0,
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xl,
  },
  switchLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.ink,
  },
  label: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: theme.colors.inkMute,
    marginTop: 2,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: theme.spacing.sm,
  },
  dangerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.danger,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  aboutLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.ink,
  },
  aboutValue: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.inkMute,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  linkText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.inkMute,
    textDecorationLine: 'underline',
  }
});
