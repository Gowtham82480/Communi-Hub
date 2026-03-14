import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Pressable, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring,
} from 'react-native-reanimated';
import { useApp } from '@/context/AppContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline as checkOnline, sendSMSToVolunteers } from '@/utils/network';

const isWeb = Platform.OS === 'web';

export default function SOSScreen() {
  const insets = useSafeAreaInsets();
  const { createEmergency } = useApp();
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const [step, setStep] = useState<'location' | 'record' | 'sending' | 'done'>('location');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingObj, setRecordingObj] = useState<Audio.Recording | null>(null);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.6);
  const recScale = useSharedValue(1);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));
  const recStyle = useAnimatedStyle(() => ({
    transform: [{ scale: recScale.value }],
  }));

  useEffect(() => {
    pulseScale.value = withRepeat(withTiming(1.18, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    pulseOpacity.value = withRepeat(withTiming(0.2, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    getLocation();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const getLocation = async () => {
    try {
      if (isWeb) {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); resolve(); },
            reject,
            { timeout: 10000 }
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

  const startRecording = async () => {
    try {
      if (isWeb) {
        Alert.alert('Voice Recording', 'Voice recording is only available on mobile devices. Tap Send SOS to submit with your location.');
        return;
      }
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Microphone permission is needed to record your voice message.');
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecordingObj(recording);
      setIsRecording(true);
      setStep('record');
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds(s => s + 1);
      }, 1000);
      recScale.value = withRepeat(withTiming(1.15, { duration: 500, easing: Easing.inOut(Easing.ease) }), -1, true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {
      console.error('Recording error:', e);
      Alert.alert('Error', 'Could not start recording. Please try again.');
    }
  };

  const stopRecording = async () => {
    if (!recordingObj) return;
    try {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      recScale.value = withSpring(1);
      setIsRecording(false);
      await recordingObj.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recordingObj.getURI();
      setVoiceUri(uri);
      setRecordingObj(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {
      console.error('Stop recording error:', e);
    }
  };

  const sendSOS = async () => {
    if (!location) {
      Alert.alert('Location Required', 'Please wait for your location to be detected or tap retry.');
      return;
    }
    setStep('sending');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const online = await checkOnline();

    if (online) {
      try {
        await createEmergency({
          reporterName: 'SOS User',
          reporterPhone: 'Unknown',
          latitude: location.lat,
          longitude: location.lng,
          emergencyType: 'rescue',
          description: voiceUri
            ? `SOS Alert with voice message. Location: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
            : `SOS Alert! Emergency at location: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}. Immediate assistance required.`,
          imageUrl: null,
          voiceNoteUrl: voiceUri || null,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setStep('done');
        setTimeout(() => router.replace('/'), 2500);
      } catch (e) {
        await sendOfflineSMS();
      }
    } else {
      await sendOfflineSMS();
    }
  };

  const sendOfflineSMS = async () => {
    try {
      const cachedPhones = await AsyncStorage.getItem('volunteer_phones');
      const phones: string[] = cachedPhones ? JSON.parse(cachedPhones) : [];
      const coords = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : 'unknown';
      const message = `🚨 SOS EMERGENCY ALERT 🚨\n\nLocation: ${coords}\nMaps: https://maps.google.com/?q=${coords}\n\nImmediate help needed! Please respond urgently.`;

      const sent = await sendSMSToVolunteers(phones, message);
      if (sent) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setStep('done');
        setTimeout(() => router.replace('/'), 2500);
      } else {
        Alert.alert(
          'Offline Mode',
          'No internet. Call emergency services or share:\n\n' + message,
          [{ text: 'OK', onPress: () => router.replace('/') }]
        );
        setStep('location');
      }
    } catch {
      Alert.alert('Error', 'Failed to send SOS. Please call 911 immediately.');
      setStep('location');
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Emergency SOS</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        {/* SOS Pulse Visual */}
        <View style={styles.sosWrapper}>
          <Animated.View style={[styles.sosRing3, pulseStyle]} />
          <Animated.View style={[styles.sosRing2, pulseStyle]} />
          <View style={styles.sosCircle}>
            <MaterialCommunityIcons name="alert-circle" size={48} color="#fff" />
            <Text style={styles.sosLabel}>SOS</Text>
          </View>
        </View>

        {/* Location Status */}
        <View style={[styles.statusCard, { borderColor: location ? '#10B98155' : locError ? '#E6394655' : '#F59E0B55' }]}>
          <View style={styles.statusRow}>
            {locError ? (
              <Feather name="alert-triangle" size={18} color="#E63946" />
            ) : location ? (
              <Feather name="map-pin" size={18} color="#10B981" />
            ) : (
              <ActivityIndicator size="small" color="#F59E0B" />
            )}
            <Text style={[styles.statusText, { color: location ? '#10B981' : locError ? '#E63946' : '#F59E0B' }]}>
              {location
                ? `Location: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                : locError
                  ? 'Location unavailable'
                  : 'Detecting your location...'}
            </Text>
          </View>
          {locError && (
            <Pressable style={styles.retryBtn} onPress={getLocation}>
              <Text style={styles.retryText}>Retry Location</Text>
            </Pressable>
          )}
        </View>

        {/* Voice Recording */}
        {step !== 'sending' && step !== 'done' && (
          <View style={styles.voiceSection}>
            <Text style={styles.voiceSectionTitle}>
              {isRecording ? 'Recording your message...' : voiceUri ? 'Voice message recorded' : 'Record voice message (optional)'}
            </Text>

            <Animated.View style={recStyle}>
              <Pressable
                style={[styles.micBtn, { backgroundColor: isRecording ? '#E63946' : voiceUri ? '#10B981' : '#1F2A3A', borderColor: isRecording ? '#E6394688' : voiceUri ? '#10B98188' : '#2D3748' }]}
                onPress={isRecording ? stopRecording : startRecording}
              >
                <Feather
                  name={isRecording ? 'square' : voiceUri ? 'check' : 'mic'}
                  size={32}
                  color="#fff"
                />
              </Pressable>
            </Animated.View>

            {isRecording && (
              <Text style={styles.timerText}>{formatTime(recordSeconds)}</Text>
            )}
            {voiceUri && !isRecording && (
              <Text style={styles.voiceReadyText}>Tap mic to re-record</Text>
            )}
            {!isRecording && !voiceUri && (
              <Text style={styles.voiceHintText}>Tap mic to describe your emergency</Text>
            )}
          </View>
        )}

        {/* Sending State */}
        {step === 'sending' && (
          <View style={styles.sendingCard}>
            <ActivityIndicator size="large" color="#E63946" />
            <Text style={styles.sendingText}>Sending SOS Alert...</Text>
            <Text style={styles.sendingSubText}>Notifying nearby volunteers</Text>
          </View>
        )}

        {/* Done State */}
        {step === 'done' && (
          <View style={styles.doneCard}>
            <MaterialCommunityIcons name="check-circle" size={56} color="#10B981" />
            <Text style={styles.doneTitle}>Help is Coming!</Text>
            <Text style={styles.doneSubText}>Nearby volunteers have been alerted with your location.</Text>
          </View>
        )}

        {/* Send Button */}
        {step !== 'sending' && step !== 'done' && (
          <Pressable
            style={[styles.sendBtn, !location && styles.sendBtnDisabled]}
            onPress={sendSOS}
            disabled={!location || isRecording}
          >
            <MaterialCommunityIcons name="send" size={22} color="#fff" />
            <Text style={styles.sendBtnText}>Send SOS</Text>
          </Pressable>
        )}

        <Text style={styles.offlineNote}>
          Works offline — sends SMS to volunteers if no internet
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#1F2A3A',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  body: { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 32, gap: 24 },
  sosWrapper: { alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  sosRing3: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90,
    backgroundColor: '#E6394622',
  },
  sosRing2: {
    position: 'absolute', width: 140, height: 140, borderRadius: 70,
    backgroundColor: '#E6394633',
  },
  sosCircle: {
    width: 110, height: 110, borderRadius: 55, backgroundColor: '#E63946',
    alignItems: 'center', justifyContent: 'center', gap: 2,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.6, shadowRadius: 20,
    elevation: 12,
  },
  sosLabel: { fontSize: 22, fontFamily: 'Inter_700Bold', color: '#fff', letterSpacing: 2 },
  statusCard: {
    width: '100%', backgroundColor: '#111827', borderRadius: 14,
    padding: 14, borderWidth: 1, gap: 10,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusText: { fontSize: 14, fontFamily: 'Inter_500Medium', flex: 1 },
  retryBtn: {
    backgroundColor: '#1F2A3A', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start',
  },
  retryText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#E63946' },
  voiceSection: { alignItems: 'center', gap: 12, width: '100%' },
  voiceSectionTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: '#F0F4FF', textAlign: 'center' },
  micBtn: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  timerText: { fontSize: 28, fontFamily: 'Inter_700Bold', color: '#E63946' },
  voiceReadyText: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#10B981' },
  voiceHintText: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  sendingCard: { alignItems: 'center', gap: 16, padding: 32 },
  sendingText: { fontSize: 20, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  sendingSubText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  doneCard: { alignItems: 'center', gap: 16, padding: 32 },
  doneTitle: { fontSize: 24, fontFamily: 'Inter_700Bold', color: '#10B981' },
  doneSubText: { fontSize: 15, fontFamily: 'Inter_400Regular', color: '#8B9BB4', textAlign: 'center', lineHeight: 22 },
  sendBtn: {
    width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: '#E63946', borderRadius: 18, paddingVertical: 20,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 10,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#fff' },
  offlineNote: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568', textAlign: 'center' },
});
