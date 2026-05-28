import * as SecureStore from 'expo-secure-store';

export const config = {
  AWS_SYNC_ENDPOINT: 'https://httpbin.org/post', // Mock endpoint for prototype
};

export const SecureStorage = {
  async setToken(token) {
    try {
      await SecureStore.setItemAsync('AUTH_TOKEN', token);
    } catch (e) {
      console.error('Failed to save token to SecureStore:', e);
    }
  },
  async getToken() {
    try {
      return await SecureStore.getItemAsync('AUTH_TOKEN');
    } catch (e) {
      console.error('Failed to read token from SecureStore:', e);
      return null;
    }
  },
  async removeToken() {
    try {
      await SecureStore.deleteItemAsync('AUTH_TOKEN');
    } catch (e) {
      console.error('Failed to remove token from SecureStore:', e);
    }
  }
};
