import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, sendSMSToVolunteers } from '@/utils/network';
import Colors from '@/constants/colors';
import { useApp, EmergencyType } from '@/context/AppContext';

const EMERGENCY_TYPES: { type: EmergencyType; label: string; icon: string; color: string }[] = [
  { type: 'flood', label: 'Flood', icon: 'water', color: Colors.emergency.flood },
  { type: 'fire', label: 'Fire', icon: 'fire', color: Colors.emergency.fire },
  { type: 'medical', label: 'Medical', icon: 'hospital-box', color: Colors.emergency.medical },
  { type: 'rescue', label: 'Rescue', icon: 'lifebuoy', color: Colors.emergency.rescue },
];

export default function ReportEmergencyScreen() {
  const insets = useSafeAreaInsets();
  const { createEmergency } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [type, setType] = useState<EmergencyType>('medical');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingObj, setRecordingObj] = useState<Audio.Recording | null>(null);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const recPulse = useSharedValue(1);
  const recStyle = useAnimatedStyle(() => ({ transform: [{ scale: recPulse.value }] }));

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;

  useEffect(() => {
    getLocation();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const getLocation = async () => {
    setLocLoading(true);
    setLocError(false);
    try {
      if (isWeb) {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); resolve(); },
            reject,
            { timeout: 12000 }
          );
        });
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocError(true);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch {
      setLocError(true);
    } finally {
      setLocLoading(false);
    }
  };

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });
      if (!res.canceled && res.assets[0]) setImageUri(res.assets[0].uri);
    } catch (e) {
      console.error('Image picker error:', e);
    }
  };

  const startRecording = async () => {
    if (isWeb) {
      Alert.alert('Mobile Only', 'Voice recording is available on the Expo Go mobile app.');
      return;
    }
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Microphone access is needed to record your voice note.');
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecordingObj(recording);
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds(s => s + 1), 1000);
      recPulse.value = withRepeat(withTiming(1.2, { duration: 500, easing: Easing.inOut(Easing.ease) }), -1, true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {
      console.error('Recording error:', e);
      Alert.alert('Error', 'Failed to start recording. Please try again.');
    }
  };

  const stopRecording = async () => {
    if (!recordingObj) return;
    try {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      recPulse.value = withSpring(1);
      setIsRecording(false);
      await recordingObj.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recordingObj.getURI();
      setVoiceUri(uri);
      setRecordingObj(null);
    } catch (e) {
      console.error('Stop recording error:', e);
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !description.trim()) {
      Alert.alert('Missing Info', 'Please fill in your name, phone, and describe the emergency.');
      return;
    }
    if (!location) {
      Alert.alert('Location Required', 'Location is required. Tap "Detect Location" to get your GPS coordinates.');
      return;
    }
    setSubmitting(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      const online = await isOnline();

      if (online) {
        await createEmergency({
          reporterName: name.trim(),
          reporterPhone: phone.trim(),
          latitude: location.lat,
          longitude: location.lng,
          emergencyType: type,
          description: description.trim(),
          imageUrl: imageUri || null,
          voiceNoteUrl: voiceUri || null,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace('/');
      } else {
        await sendOfflineSMS();
      }
    } catch {
      await sendOfflineSMS();
    } finally {
      setSubmitting(false);
    }
  };

  const sendOfflineSMS = async () => {
    try {
      const cachedPhones = await AsyncStorage.getItem('volunteer_phones');
      const phones: string[] = cachedPhones ? JSON.parse(cachedPhones) : [];
      const coords = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : 'unknown';
      const message = `🚨 EMERGENCY ALERT - ${type.toUpperCase()}\n\nReporter: ${name} | ${phone}\nDescription: ${description}\nLocation: ${coords}\nMaps: https://maps.google.com/?q=${coords}\n\nPlease respond urgently!`;

      const sent = await sendSMSToVolunteers(phones, message);
      if (sent) {
        Alert.alert('Alert Sent via SMS', 'No internet detected. Emergency alert sent to volunteers via SMS.', [
          { text: 'OK', onPress: () => router.replace('/') },
        ]);
      } else {
        Alert.alert(
          'Offline — No Internet',
          'Could not reach server. Call 911 or share:\n\n' + message,
          [{ text: 'OK', onPress: () => router.replace('/') }]
        );
      }
    } catch {
      Alert.alert('Error', 'Failed to submit. Please call 911 immediately.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="x" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Report Emergency</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Emergency Type */}
          <Text style={styles.label}>Emergency Type</Text>
          <View style={styles.typeGrid}>
            {EMERGENCY_TYPES.map(t => (
              <Pressable
                key={t.type}
                style={[styles.typeBtn, {
                  borderColor: t.color + (type === t.type ? 'CC' : '33'),
                  backgroundColor: type === t.type ? t.color + '33' : '#1F2A3A',
                }]}
                onPress={() => setType(t.type)}
              >
                <MaterialCommunityIcons name={t.icon as any} size={26} color={t.color} />
                <Text style={[styles.typeBtnLabel, { color: t.color }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Name */}
          <Text style={styles.label}>Your Name *</Text>
          <TextInput
            style={styles.input} value={name} onChangeText={setName}
            placeholder="Enter your name" placeholderTextColor="#4A5568"
          />

          {/* Phone */}
          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={styles.input} value={phone} onChangeText={setPhone}
            placeholder="Enter phone number" placeholderTextColor="#4A5568"
            keyboardType="phone-pad"
          />

          {/* Description */}
          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={description} onChangeText={setDescription}
            placeholder="Describe the emergency situation..."
            placeholderTextColor="#4A5568"
            multiline numberOfLines={4} textAlignVertical="top"
          />

          {/* Location - auto detected */}
          <Text style={styles.label}>Location</Text>
          <Pressable style={styles.locationBtn} onPress={getLocation} disabled={locLoading}>
            {locLoading ? (
              <ActivityIndicator size="small" color="#10B981" />
            ) : (
              <Feather name="map-pin" size={18} color={location ? '#10B981' : locError ? '#E63946' : '#F59E0B'} />
            )}
            <Text style={[styles.locationText, {
              color: location ? '#10B981' : locError ? '#E63946' : '#F59E0B',
            }]}>
              {locLoading
                ? 'Detecting location...'
                : location
                  ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
                  : locError
                    ? 'Location failed — tap to retry'
                    : 'Detecting your GPS location...'}
            </Text>
            {location && <Feather name="check" size={16} color="#10B981" />}
            {locError && !locLoading && <Feather name="refresh-cw" size={16} color="#E63946" />}
          </Pressable>

          {/* Image Upload */}
          <Text style={styles.label}>Upload Image (Optional)</Text>
          <Pressable style={styles.uploadBtn} onPress={pickImage}>
            <Feather name={imageUri ? 'check-circle' : 'image'} size={20} color={imageUri ? '#10B981' : '#8B9BB4'} />
            <Text style={[styles.uploadText, { color: imageUri ? '#10B981' : '#8B9BB4' }]}>
              {imageUri ? 'Image Selected ✓' : 'Select Photo Evidence'}
            </Text>
          </Pressable>

          {/* Voice Note */}
          <Text style={styles.label}>Voice Note (Optional)</Text>
          <View style={styles.voiceRow}>
            <Animated.View style={recStyle}>
              <Pressable
                style={[styles.recBtn, {
                  backgroundColor: isRecording ? '#E63946' : voiceUri ? '#10B98133' : '#1F2A3A',
                  borderColor: isRecording ? '#E63946' : voiceUri ? '#10B981' : '#2D3748',
                }]}
                onPress={isRecording ? stopRecording : startRecording}
              >
                <Feather name={isRecording ? 'square' : voiceUri ? 'check' : 'mic'} size={20} color={isRecording ? '#fff' : voiceUri ? '#10B981' : '#8B9BB4'} />
              </Pressable>
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={styles.voiceText}>
                {isRecording ? `Recording... ${formatTime(recordSeconds)}` : voiceUri ? 'Voice note recorded' : 'Tap mic to record voice note'}
              </Text>
              {voiceUri && !isRecording && (
                <Text style={styles.voiceSubText}>Tap to re-record</Text>
              )}
            </View>
            {voiceUri && !isRecording && <Feather name="check-circle" size={16} color="#10B981" />}
          </View>

          {/* Submit */}
          <Pressable
            style={[styles.submitBtn, (submitting || isRecording) && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting || isRecording}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="alert-circle" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>Submit Emergency Report</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.offlineNote}>
            No internet? Alert will be sent to volunteers via SMS
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 16,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  content: { padding: 20, gap: 4 },
  label: {
    fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4',
    marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  typeGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  typeBtn: {
    flex: 1, minWidth: '45%', flexDirection: 'row', alignItems: 'center',
    gap: 8, padding: 14, borderRadius: 14, borderWidth: 1.5,
  },
  typeBtnLabel: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  input: {
    backgroundColor: '#111827', borderRadius: 12, padding: 14,
    color: '#F0F4FF', fontFamily: 'Inter_400Regular', fontSize: 15,
    borderWidth: 1, borderColor: '#1F2A3A',
  },
  textarea: { height: 100 },
  locationBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#111827', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#1F2A3A',
  },
  locationText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14 },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#111827', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#1F2A3A',
  },
  uploadText: { fontFamily: 'Inter_400Regular', fontSize: 14 },
  voiceRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#111827', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#1F2A3A',
  },
  recBtn: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  voiceText: { fontSize: 14, fontFamily: 'Inter_500Medium', color: '#8B9BB4' },
  voiceSubText: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568', marginTop: 2 },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#E63946', borderRadius: 16, paddingVertical: 18, marginTop: 24,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
  offlineNote: {
    fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568',
    textAlign: 'center', marginTop: 8,
  },
});
