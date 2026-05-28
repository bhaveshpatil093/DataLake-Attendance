import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';

const ToastContext = createContext(null);

// Global ref for non-React files
export const globalToastRef = {
  current: null
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider = ({ children }) => {
  const [queue, setQueue] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  
  const translateY = useRef(new Animated.Value(50)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const showToast = useCallback((message, type = 'info', duration = 3000) => {
    const newToast = { id: Date.now().toString(), message, type, duration };
    setQueue((prev) => [...prev, newToast]);
  }, []);

  // Expose global ref
  useEffect(() => {
    globalToastRef.current = { showToast };
  }, [showToast]);

  // Queue Processing
  useEffect(() => {
    if (queue.length > 0 && !activeToast) {
      const next = queue[0];
      setActiveToast(next);
      setQueue((prev) => prev.slice(1));
    }
  }, [queue, activeToast]);

  // Animation Cycle
  useEffect(() => {
    if (activeToast) {
      // Animate In
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 250,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        })
      ]).start();

      // Hold and Animate Out
      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: 20,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          })
        ]).start(() => {
          setActiveToast(null);
        });
      }, activeToast.duration);

      return () => clearTimeout(timer);
    }
  }, [activeToast, translateY, opacity]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {activeToast && (
        <Animated.View 
          style={[
            styles.toastContainer, 
            {
              transform: [{ translateY }],
              opacity,
            }
          ]}
        >
          <View style={[styles.pill, styles[`pill_${activeToast.type}`]]}>
            {activeToast.type === 'success' && <Feather name="check-circle" size={20} color={theme.colors.primaryEmerald} style={styles.icon} />}
            {activeToast.type === 'error' && <Feather name="alert-circle" size={20} color="#e11d48" style={styles.icon} />}
            {activeToast.type === 'warning' && <Feather name="alert-triangle" size={20} color={theme.colors.amberFg} style={styles.icon} />}
            {activeToast.type === 'info' && <Feather name="info" size={20} color={theme.colors.canvasWhite} style={styles.icon} />}
            <Text style={[styles.message, styles[`message_${activeToast.type}`]]}>
              {activeToast.message}
            </Text>
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    bottom: 100, // Fixed above typical tab bars/buttons
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.colors.canvasWhite,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    borderLeftWidth: 4,
  },
  pill_success: {
    borderLeftColor: theme.colors.primaryEmerald,
  },
  pill_error: {
    borderLeftColor: theme.colors.danger,
  },
  pill_warning: {
    borderLeftColor: theme.colors.amberFg,
  },
  pill_info: {
    borderLeftColor: 'transparent',
    borderLeftWidth: 0,
    backgroundColor: theme.colors.canvasNight,
  },
  icon: {
    marginRight: 10,
  },
  message: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    flexShrink: 1,
  },
  message_success: { color: theme.colors.ink },
  message_error: { color: theme.colors.ink },
  message_warning: { color: theme.colors.ink },
  message_info: { color: theme.colors.canvasWhite },
});
