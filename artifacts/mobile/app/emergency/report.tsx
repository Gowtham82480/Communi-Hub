import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Alert, ActivityIndicator, useColorScheme, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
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
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);

  const recPulse = useSharedValue(1);
  const recStyle = useAnimatedStyle(() => ({ transform: [{ scale: recPulse.value }] }));

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;

  const getLocation = async () => {
    setLocLoading(true);
    try {
      if (Platform.OS === 'web') {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => {
              setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
              resolve();
            },
            reject,
            { timeout: 10000 }
          );
        });
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Location access is required');
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to get location');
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
      if (!res.canceled && res.assets[0]) {
        setImageUri(res.assets[0].uri);
      }
    } catch (e) {
      console.error('Image picker error:', e);
    }
  };

  const startRecording = async () => {
    try {
      if (Platform.OS === 'web') {
        Alert.alert('Voice Note', 'Voice recording not available on web');
        return;
      }
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Microphone access needed');
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(rec);
      setIsRecording(true);
      recPulse.value = withRepeat(withTiming(1.2, { duration: 600, easing: Easing.inOut(Easing.ease) }), -1, true);
    } catch (e) {
      console.error('Recording error:', e);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    try {
      recPulse.value = withTiming(1);
      setIsRecording(false);
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setVoiceUri(uri);
      setRecording(null);
    } catch (e) {
      console.error('Stop recording error:', e);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !description.trim()) {
      Alert.alert('Missing Info', 'Please fill in all required fields');
      return;
    }
    if (!location) {
      Alert.alert('Location Required', 'Please detect your location first');
      return;
    }

    setSubmitting(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      await createEmergency({
        reporterName: name,
        reporterPhone: phone,
        latitude: location.lat,
        longitude: location.lng,
        emergencyType: type,
        description,
        imageUrl: imageUri || null,
        voiceNoteUrl: voiceUri || null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Emergency Reported', 'Help is on the way! Nearby volunteers have been notified.', [
        { text: 'OK', onPress: () => router.replace('/') },
      ]);
    } catch (e) {
      Alert.alert('Error', 'Failed to submit emergency report');
    } finally {
      setSubmitting(false);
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
                style={[styles.typeBtn, { borderColor: t.color + (type === t.type ? 'CC' : '33'), backgroundColor: type === t.type ? t.color + '33' : '#1F2A3A' }]}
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
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter your name"
            placeholderTextColor="#4A5568"
          />

          {/* Phone */}
          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Enter phone number"
            placeholderTextColor="#4A5568"
            keyboardType="phone-pad"
          />

          {/* Description */}
          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the emergency situation..."
            placeholderTextColor="#4A5568"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          {/* Location */}
          <Text style={styles.label}>Location</Text>
          <Pressable style={styles.locationBtn} onPress={getLocation} disabled={locLoading}>
            {locLoading ? (
              <ActivityIndicator size="small" color="#10B981" />
            ) : (
              <Feather name="map-pin" size={18} color={location ? '#10B981' : '#8B9BB4'} />
            )}
            <Text style={[styles.locationText, { color: location ? '#10B981' : '#8B9BB4' }]}>
              {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : 'Detect GPS Location'}
            </Text>
            {location && <Feather name="check" size={16} color="#10B981" />}
          </Pressable>

          {/* Image Upload */}
          <Text style={styles.label}>Upload Image</Text>
          <Pressable style={styles.uploadBtn} onPress={pickImage}>
            <Feather name={imageUri ? 'check-circle' : 'image'} size={20} color={imageUri ? '#10B981' : '#8B9BB4'} />
            <Text style={[styles.uploadText, { color: imageUri ? '#10B981' : '#8B9BB4' }]}>
              {imageUri ? 'Image Selected' : 'Select Photo'}
            </Text>
          </Pressable>

          {/* Voice Note */}
          <Text style={styles.label}>Voice Note</Text>
          <View style={styles.voiceRow}>
            <Animated.View style={recStyle}>
              <Pressable
                style={[styles.recBtn, { backgroundColor: isRecording ? '#E63946' : '#1F2A3A', borderColor: isRecording ? '#E63946' : '#2D3748' }]}
                onPress={isRecording ? stopRecording : startRecording}
              >
                <Feather name={isRecording ? 'square' : 'mic'} size={20} color={isRecording ? '#fff' : '#8B9BB4'} />
              </Pressable>
            </Animated.View>
            <Text style={styles.voiceText}>
              {isRecording ? 'Recording... tap to stop' : voiceUri ? 'Voice note recorded' : 'Tap to record'}
            </Text>
            {voiceUri && <Feather name="check-circle" size={16} color="#10B981" />}
          </View>

          {/* Submit */}
          <Pressable
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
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
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0E1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#1F2A3A',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1F2A3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  content: { padding: 20, gap: 4 },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    color: '#8B9BB4',
    marginBottom: 8,
    marginTop: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  typeGrid: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  typeBtn: {
    flex: 1,
    minWidth: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  typeBtnLabel: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  input: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    color: '#F0F4FF',
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  textarea: {
    height: 100,
  },
  locationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  locationText: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  uploadText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  recBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  voiceText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#E63946',
    borderRadius: 16,
    paddingVertical: 18,
    marginTop: 24,
    shadowColor: '#E63946',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: '#fff',
  },
});
