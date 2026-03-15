import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '@/context/AppContext';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { isOnline as checkOnline, sendSMSToVolunteers } from '@/utils/network';

const isWeb = Platform.OS === 'web';

export default function SOSScreen() {
  const insets = useSafeAreaInsets();
  const { createEmergency } = useApp();
  const topPad = isWeb ? 67 : insets.top;

  const [step, setStep] = useState<'ready' | 'sending' | 'done'>('ready');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState(false);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.6);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  useEffect(() => {
    pulseScale.value = withRepeat(withTiming(1.18, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    pulseOpacity.value = withRepeat(withTiming(0.2, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    getLocation();
  }, []);

  const getLocation = async () => {
    setLocError(false);
    try {
      if (isWeb) {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); resolve(); },
            reject, { timeout: 12000 }
          );
        });
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { setLocError(true); return; }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch {
      setLocError(true);
    }
  };

  const sendSOS = async () => {
    if (!location) {
      Alert.alert('Location Required', 'Please wait for location detection or tap retry.');
      return;
    }
    setStep('sending');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const online = await checkOnline();
    if (online) {
      try {
        await createEmergency({
          reporterName: 'SOS Alert',
          reporterPhone: 'SOS',
          latitude: location.lat,
          longitude: location.lng,
          emergencyType: 'rescue',
          description: voiceUri
            ? `SOS ALERT with voice message. Location: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
            : `SOS ALERT! Emergency at ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}. Immediate help needed.`,
          imageUrl: null,
          voiceNoteUrl: voiceUri,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setStep('done');
        setTimeout(() => router.replace('/'), 2500);
        return;
      } catch { /* fall through to SMS */ }
    }

    // Offline / API failure fallback → SMS
    const cachedPhones = await AsyncStorage.getItem('volunteer_phones');
    const phones: string[] = cachedPhones ? JSON.parse(cachedPhones) : [];
    const coords = `${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
    const msg = `🚨 SOS EMERGENCY 🚨\nLocation: ${coords}\nMaps: https://maps.google.com/?q=${coords}\nImmediate help needed!`;
    const sent = await sendSMSToVolunteers(phones, msg);
    if (sent) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep('done');
      setTimeout(() => router.replace('/'), 2500);
    } else {
      Alert.alert('Offline', 'No internet. Share this with emergency contacts:\n\n' + msg,
        [{ text: 'OK', onPress: () => router.replace('/') }]);
      setStep('ready');
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Emergency SOS</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        {/* Pulsing SOS circle */}
        <View style={styles.sosWrapper}>
          <Animated.View style={[styles.sosRingOuter, pulseStyle]} />
          <Animated.View style={[styles.sosRingInner, pulseStyle]} />
          <View style={styles.sosCircle}>
            <MaterialCommunityIcons name="alert-circle" size={46} color="#fff" />
            <Text style={styles.sosLabel}>SOS</Text>
          </View>
        </View>

        {/* Location card */}
        <View style={[styles.locCard, {
          borderColor: location ? '#10B98155' : locError ? '#E6394655' : '#F59E0B55',
        }]}>
          <View style={styles.locRow}>
            {locError
              ? <Feather name="alert-triangle" size={16} color="#E63946" />
              : location
                ? <Feather name="map-pin" size={16} color="#10B981" />
                : <ActivityIndicator size="small" color="#F59E0B" />
            }
            <Text style={[styles.locText, {
              color: location ? '#10B981' : locError ? '#E63946' : '#F59E0B',
            }]} numberOfLines={1}>
              {location
                ? `📍 ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                : locError ? 'Location unavailable — tap to retry' : 'Detecting location...'}
            </Text>
          </View>
          {locError && (
            <Pressable style={styles.retryBtn} onPress={getLocation}>
              <Feather name="refresh-cw" size={13} color="#E63946" />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          )}
        </View>

        {/* Voice recorder */}
        {step === 'ready' && (
          <View style={{ width: '100%' }}>
            <Text style={styles.sectionLabel}>Record voice message (optional)</Text>
            <VoiceRecorder
              onRecordingComplete={uri => setVoiceUri(uri)}
              onRecordingClear={() => setVoiceUri(null)}
            />
          </View>
        )}

        {/* Sending state */}
        {step === 'sending' && (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color="#E63946" />
            <Text style={styles.stateTitle}>Sending SOS...</Text>
            <Text style={styles.stateSub}>Notifying nearby volunteers</Text>
          </View>
        )}

        {/* Done state */}
        {step === 'done' && (
          <View style={styles.stateBox}>
            <MaterialCommunityIcons name="check-circle" size={56} color="#10B981" />
            <Text style={[styles.stateTitle, { color: '#10B981' }]}>Help is Coming!</Text>
            <Text style={styles.stateSub}>Volunteers have been alerted with your location.</Text>
          </View>
        )}

        {step === 'ready' && (
          <>
            <Pressable
              style={[styles.sendBtn, !location && styles.sendBtnOff]}
              onPress={sendSOS}
              disabled={!location}
            >
              <MaterialCommunityIcons name="send" size={22} color="#fff" />
              <Text style={styles.sendBtnText}>Send SOS to Volunteers</Text>
            </Pressable>
            <Text style={styles.offlineNote}>Works offline — sends SMS if no internet</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 14,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  body: { flex: 1, alignItems: 'center', paddingHorizontal: 20, paddingTop: 28, gap: 20 },
  sosWrapper: { alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  sosRingOuter: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90,
    backgroundColor: '#E6394622',
  },
  sosRingInner: {
    position: 'absolute', width: 140, height: 140, borderRadius: 70,
    backgroundColor: '#E6394633',
  },
  sosCircle: {
    width: 110, height: 110, borderRadius: 55, backgroundColor: '#E63946',
    alignItems: 'center', justifyContent: 'center', gap: 2,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.6, shadowRadius: 20, elevation: 12,
  },
  sosLabel: { fontSize: 22, fontFamily: 'Inter_700Bold', color: '#fff', letterSpacing: 2 },
  locCard: {
    width: '100%', backgroundColor: '#111827', borderRadius: 14,
    padding: 14, borderWidth: 1, gap: 8,
  },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1 },
  retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#1F2A3A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  retryText: { fontSize: 12, fontFamily: 'Inter_600SemiBold', color: '#E63946' },
  sectionLabel: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  stateBox: { alignItems: 'center', gap: 14, padding: 24 },
  stateTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  stateSub: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4', textAlign: 'center' },
  sendBtn: {
    width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: '#E63946', borderRadius: 18, paddingVertical: 20,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 10,
  },
  sendBtnOff: { opacity: 0.5 },
  sendBtnText: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#fff' },
  offlineNote: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568', textAlign: 'center' },
});
