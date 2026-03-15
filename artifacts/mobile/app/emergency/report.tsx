import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '@/constants/colors';
import { useApp, EmergencyType } from '@/context/AppContext';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { isOnline, sendSMSToVolunteers } from '@/utils/network';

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
  const [voiceUri, setVoiceUri] = useState<string | null>(null);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;

  useEffect(() => { getLocation(); }, []);

  const getLocation = async () => {
    setLocLoading(true);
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
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch { setLocError(true); } finally { setLocLoading(false); }
  };

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
      if (!res.canceled && res.assets[0]) setImageUri(res.assets[0].uri);
    } catch (e) { console.error('Image picker error:', e); }
  };

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !description.trim()) {
      Alert.alert('Missing Info', 'Please fill in name, phone and description.');
      return;
    }
    if (!location) {
      Alert.alert('Location Required', 'Location is needed. Tap the location bar to retry.');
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
    } catch { await sendOfflineSMS(); }
    finally { setSubmitting(false); }
  };

  const sendOfflineSMS = async () => {
    const cachedPhones = await AsyncStorage.getItem('volunteer_phones');
    const phones: string[] = cachedPhones ? JSON.parse(cachedPhones) : [];
    const coords = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : 'unknown';
    const msg = `🚨 ${type.toUpperCase()} EMERGENCY\nReporter: ${name} | ${phone}\n${description}\nLocation: ${coords}\nhttps://maps.google.com/?q=${coords}`;
    const sent = await sendSMSToVolunteers(phones, msg);
    if (sent) {
      Alert.alert('Sent via SMS', 'No internet — emergency sent to volunteers via SMS.', [{ text: 'OK', onPress: () => router.replace('/') }]);
    } else {
      Alert.alert('Offline', 'No internet. Please call 911 or share this:\n\n' + msg, [{ text: 'OK', onPress: () => router.replace('/') }]);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="x" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Report Emergency</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Emergency type */}
          <Text style={styles.label}>Emergency Type</Text>
          <View style={styles.typeGrid}>
            {EMERGENCY_TYPES.map(t => (
              <Pressable key={t.type}
                style={[styles.typeBtn, { borderColor: t.color + (type === t.type ? 'CC' : '33'), backgroundColor: type === t.type ? t.color + '33' : '#1F2A3A' }]}
                onPress={() => setType(t.type)}>
                <MaterialCommunityIcons name={t.icon as any} size={26} color={t.color} />
                <Text style={[styles.typeBtnLabel, { color: t.color }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Your Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter your name" placeholderTextColor="#4A5568" />

          <Text style={styles.label}>Phone Number *</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Enter phone number" placeholderTextColor="#4A5568" keyboardType="phone-pad" />

          <Text style={styles.label}>Description *</Text>
          <TextInput style={[styles.input, styles.textarea]} value={description} onChangeText={setDescription} placeholder="Describe the emergency..." placeholderTextColor="#4A5568" multiline numberOfLines={4} textAlignVertical="top" />

          {/* Location */}
          <Text style={styles.label}>Location</Text>
          <Pressable style={styles.locationBtn} onPress={getLocation} disabled={locLoading}>
            {locLoading ? <ActivityIndicator size="small" color="#10B981" /> : <Feather name="map-pin" size={18} color={location ? '#10B981' : locError ? '#E63946' : '#F59E0B'} />}
            <Text style={[styles.locationText, { color: location ? '#10B981' : locError ? '#E63946' : '#F59E0B' }]} numberOfLines={1}>
              {locLoading ? 'Detecting...' : location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : locError ? 'Failed — tap to retry' : 'Detecting GPS...'}
            </Text>
            {location && <Feather name="check" size={16} color="#10B981" />}
            {locError && !locLoading && <Feather name="refresh-cw" size={16} color="#E63946" />}
          </Pressable>

          {/* Image */}
          <Text style={styles.label}>Photo Evidence (Optional)</Text>
          <Pressable style={styles.uploadBtn} onPress={pickImage}>
            <Feather name={imageUri ? 'check-circle' : 'image'} size={20} color={imageUri ? '#10B981' : '#8B9BB4'} />
            <Text style={[styles.uploadText, { color: imageUri ? '#10B981' : '#8B9BB4' }]}>{imageUri ? 'Photo selected ✓' : 'Select photo'}</Text>
          </Pressable>

          {/* Voice Note */}
          <Text style={styles.label}>Voice Note (Optional)</Text>
          <VoiceRecorder
            onRecordingComplete={uri => setVoiceUri(uri)}
            onRecordingClear={() => setVoiceUri(null)}
          />

          <Pressable style={[styles.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
            {submitting ? <ActivityIndicator size="small" color="#fff" /> : (
              <>
                <MaterialCommunityIcons name="alert-circle" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>Submit Emergency Report</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.offlineNote}>Alert is sent only to verified volunteers — not visible to other users</Text>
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
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  content: { padding: 20, gap: 4 },
  label: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4', marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  typeGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  typeBtn: { flex: 1, minWidth: '45%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 14, borderWidth: 1.5 },
  typeBtnLabel: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  input: { backgroundColor: '#111827', borderRadius: 12, padding: 14, color: '#F0F4FF', fontFamily: 'Inter_400Regular', fontSize: 15, borderWidth: 1, borderColor: '#1F2A3A' },
  textarea: { height: 100 },
  locationBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#111827', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#1F2A3A' },
  locationText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14 },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#111827', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#1F2A3A' },
  uploadText: { fontFamily: 'Inter_400Regular', fontSize: 14 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#E63946', borderRadius: 16, paddingVertical: 18, marginTop: 24, shadowColor: '#E63946', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  submitBtnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
  offlineNote: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568', textAlign: 'center', marginTop: 10, lineHeight: 18 },
});
