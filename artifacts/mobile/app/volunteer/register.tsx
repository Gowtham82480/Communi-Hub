import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Alert, ActivityIndicator, useColorScheme, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp, VolunteerSkill } from '@/context/AppContext';

const SKILLS: { value: VolunteerSkill; label: string; icon: string; color: string }[] = [
  { value: 'doctor', label: 'Doctor', icon: 'stethoscope', color: Colors.skills.doctor },
  { value: 'driver', label: 'Driver', icon: 'car', color: Colors.skills.driver },
  { value: 'engineer', label: 'Engineer', icon: 'wrench', color: Colors.skills.engineer },
  { value: 'first_aid', label: 'First Aid', icon: 'medical-bag', color: Colors.skills.first_aid },
  { value: 'rescue_worker', label: 'Rescue Worker', icon: 'lifebuoy', color: Colors.skills.rescue_worker },
];

export default function RegisterVolunteerScreen() {
  const insets = useSafeAreaInsets();
  const { createVolunteer, setCurrentVolunteerId, updateVolunteerLocation } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<VolunteerSkill[]>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;

  const toggleSkill = (skill: VolunteerSkill) => {
    setSelectedSkills(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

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
          Alert.alert('Permission Required', 'Location access is needed to match you with nearby emergencies');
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

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !email.trim()) {
      Alert.alert('Missing Info', 'Please fill in all required fields');
      return;
    }
    if (selectedSkills.length === 0) {
      Alert.alert('Skills Required', 'Please select at least one skill');
      return;
    }

    setSubmitting(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const volunteer = await createVolunteer({
        name,
        phone,
        email,
        skills: selectedSkills,
        latitude: location?.lat || null,
        longitude: location?.lng || null,
        proofDocumentUrl: 'https://placeholder.doc/proof',
      });

      await setCurrentVolunteerId(volunteer.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const statusMsg = volunteer.verificationStatus === 'verified'
        ? 'You are now verified and can accept emergency tasks!'
        : volunteer.verificationStatus === 'suspicious'
        ? 'Your profile needs review. You can update your proof documents.'
        : 'Your registration is pending review.';

      Alert.alert(
        volunteer.verificationStatus === 'verified' ? 'Registration Complete' : 'Registration Submitted',
        statusMsg,
        [{ text: 'Go to Dashboard', onPress: () => router.replace('/(tabs)/dashboard') }]
      );
    } catch (e) {
      Alert.alert('Error', 'Failed to register. Please try again.');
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
          <Text style={styles.headerTitle}>Join as Volunteer</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Info Banner */}
          <View style={styles.infoBanner}>
            <MaterialCommunityIcons name="shield-check" size={24} color="#3B82F6" />
            <Text style={styles.infoText}>AI verification will review your profile and skills to match you with appropriate emergencies</Text>
          </View>

          {/* Name */}
          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter your full name"
            placeholderTextColor="#4A5568"
          />

          {/* Phone */}
          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Enter phone number for SMS alerts"
            placeholderTextColor="#4A5568"
            keyboardType="phone-pad"
          />

          {/* Email */}
          <Text style={styles.label}>Email Address *</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email"
            placeholderTextColor="#4A5568"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {/* Skills */}
          <Text style={styles.label}>Your Skills *</Text>
          <View style={styles.skillsGrid}>
            {SKILLS.map(skill => {
              const selected = selectedSkills.includes(skill.value);
              return (
                <Pressable
                  key={skill.value}
                  style={[
                    styles.skillBtn,
                    {
                      backgroundColor: selected ? skill.color + '33' : '#111827',
                      borderColor: selected ? skill.color + 'CC' : '#1F2A3A',
                    }
                  ]}
                  onPress={() => toggleSkill(skill.value)}
                >
                  <MaterialCommunityIcons name={skill.icon as any} size={22} color={selected ? skill.color : '#4A5568'} />
                  <Text style={[styles.skillBtnLabel, { color: selected ? skill.color : '#8B9BB4' }]}>{skill.label}</Text>
                  {selected && <Feather name="check" size={14} color={skill.color} style={styles.checkIcon} />}
                </Pressable>
              );
            })}
          </View>

          {/* Location */}
          <Text style={styles.label}>GPS Location</Text>
          <Pressable style={styles.locationBtn} onPress={getLocation} disabled={locLoading}>
            {locLoading ? (
              <ActivityIndicator size="small" color="#10B981" />
            ) : (
              <Feather name="map-pin" size={18} color={location ? '#10B981' : '#8B9BB4'} />
            )}
            <Text style={[styles.locationText, { color: location ? '#10B981' : '#8B9BB4' }]}>
              {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : 'Detect Your Location'}
            </Text>
            {location && <Feather name="check" size={16} color="#10B981" />}
          </Pressable>

          {/* Note on verification */}
          <View style={styles.noteBox}>
            <MaterialCommunityIcons name="information" size={18} color="#F59E0B" />
            <Text style={styles.noteText}>
              Volunteers with proof documents and valid skills are automatically verified.
              Only verified volunteers can accept emergency tasks.
            </Text>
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
                <MaterialCommunityIcons name="account-check" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>Register as Volunteer</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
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
  infoBanner: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#3B82F622',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#3B82F633',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    lineHeight: 19,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    color: '#8B9BB4',
    marginBottom: 8,
    marginTop: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  skillsGrid: { gap: 10 },
  skillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  skillBtnLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  checkIcon: { marginLeft: 'auto' },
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
  noteBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#F59E0B11',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F59E0B22',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    lineHeight: 19,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    paddingVertical: 18,
    marginTop: 24,
    shadowColor: '#3B82F6',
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
