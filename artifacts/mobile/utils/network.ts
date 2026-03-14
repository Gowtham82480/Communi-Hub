import { Platform } from 'react-native';

export async function isOnline(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
  try {
    const NetInfo = await import('@react-native-community/netinfo');
    const state = await NetInfo.default.fetch();
    return !!(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return true;
  }
}

export async function sendSMSToVolunteers(phones: string[], message: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const SMS = await import('expo-sms');
    const available = await SMS.isAvailableAsync();
    if (available && phones.length > 0) {
      await SMS.sendSMSAsync(phones, message);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
