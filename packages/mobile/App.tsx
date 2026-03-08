import React, { useEffect } from 'react';
import { PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { PurpleTheme } from './src/theme/purple';
import AppNavigator from './src/navigation/AppNavigator';
import { useAuthStore } from './src/stores/authStore';
import { socketService } from './src/services/socket';
import { authApi } from './src/services/api';

export default function App() {
  const loadStoredAuth = useAuthStore((s) => s.loadStoredAuth);
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // Load persisted token on app start
  useEffect(() => {
    loadStoredAuth();
  }, []);

  // Validate token by fetching current user
  useEffect(() => {
    if (!token) return;

    const validate = async () => {
      try {
        const user = await authApi.me();
        setUser(user);
        // Mark as authenticated after user fetch succeeds
        useAuthStore.setState({ isAuthenticated: true });
        socketService.connect();
      } catch {
        // Token invalid, clear auth
        await clearAuth();
      }
    };

    validate();
  }, [token]);

  // Disconnect socket on logout
  useEffect(() => {
    if (!isAuthenticated) {
      socketService.disconnect();
    }
  }, [isAuthenticated]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PaperProvider theme={PurpleTheme}>
          <AppNavigator />
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
