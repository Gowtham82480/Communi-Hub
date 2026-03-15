import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp, VolunteerSkill } from '@/context/AppContext';

const SKILLS: { value: VolunteerSkill; label: string; icon: string; color: string; desc: string }[] = [
  { value: 'doctor', label: 'Doctor / Medical', icon: 'stethoscope', color: Colors.skills.doctor, desc: 'Medical certification required' },
  { value: 'driver', label: 'Driver / Transport', icon: 'car', color: Colors.skills.driver, desc: 'Valid driving license required' },
  { value: 'engineer', label: 'Engineer', icon: 'wrench', color: Colors.skills.engineer, desc: 'Engineering credential required' },
  { value: 'first_aid', label: 'First Aid', icon: 'medical-bag', color: Colors.skills.first_aid, desc: 'First aid certificate required' },
  { value: 'rescue_worker', label: 'Rescue Worker', icon: 'lifebuoy', color: Colors.skills.rescue_worker, desc: 'Rescue certification required' },
];

export default function RegisterVolunteerScreen() {
  const insets = useSafeAreaInsets();
  const { createVolunteer, setCurrentVolunteerId } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<VolunteerSkill[]>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [certDocName, setCertDocName] = useState<string | null>(null);
  const [certDocUri, setCertDocUri] = useState<string | null>(null);
  const [certUrl, setCertUrl] = useState('');
  const [certMode, setCertMode] = useState<'upload' | 'url'>('upload');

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
      if (isWeb) {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); resolve(); },
            reject, { timeout: 10000 }
          );
        });
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission Required', 'Location access needed to match nearby emergencies'); return; }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch { Alert.alert('Error', 'Failed to get location'); }
    finally { setLocLoading(false); }
  };

  const pickDocument = async () => {
    if (isWeb) {
      Alert.alert('Web', 'Please enter a URL to your certification document below instead.');
      setCertMode('url');
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        setCertDocName(result.assets[0].name);
        setCertDocUri(result.assets[0].uri);
      }
    } catch (e) {
      console.error('Document picker error:', e);
    }
  };

  const getProofDocUrl = (): string | null => {
    if (certMode === 'url' && certUrl.trim()) return certUrl.trim();
    if (certMode === 'upload' && certDocUri) return certDocUri;
    return null;
  };

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !email.trim()) {
      Alert.alert('Missing Info', 'Please fill in name, phone and email.');
      return;
    }
    if (selectedSkills.length === 0) {
      Alert.alert('Skills Required', 'Please select at least one skill.');
      return;
    }
    const proofDocumentUrl = getProofDocUrl();
    if (!proofDocumentUrl) {
      Alert.alert(
        'Certification Required',
        'Please upload your certification document or provide a URL to it. Without certification, you will not be verified.',
        [
          { text: 'Submit Anyway', style: 'destructive', onPress: () => doSubmit(null) },
          { text: 'Add Certification', style: 'default' },
        ]
      );
      return;
    }
    await doSubmit(proofDocumentUrl);
  };

  const doSubmit = async (proofDocumentUrl: string | null) => {
    setSubmitting(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const volunteer = await createVolunteer({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        skills: selectedSkills,
        latitude: location?.lat || null,
        longitude: location?.lng || null,
        proofDocumentUrl,
      });

      await setCurrentVolunteerId(volunteer.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const isVerified = volunteer.verificationStatus === 'verified';
      Alert.alert(
        isVerified ? '✓ Verified Volunteer' : 'Registration Submitted',
        isVerified
          ? 'Your certification was verified! You can now accept emergency tasks from the Volunteer Dashboard.'
          : volunteer.verificationStatus === 'suspicious'
            ? 'Your profile needs review. Please ensure your certification document is valid.'
            : 'Your registration is pending review. You will be notified when approved.',
        [{ text: 'Go to Dashboard', onPress: () => router.replace('/(tabs)/dashboard') }]
      );
    } catch {
      Alert.alert('Error', 'Failed to register. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="x" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Join as Volunteer</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.infoBanner}>
            <MaterialCommunityIcons name="shield-check" size={22} color="#3B82F6" />
            <Text style={styles.infoText}>Your certification is verified by our system. Only verified volunteers receive emergency alerts via SMS.</Text>
          </View>

          <Text style={styles.label}>Full Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter your full name" placeholderTextColor="#4A5568" />

          <Text style={styles.label}>Phone Number *</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Phone for SMS alerts" placeholderTextColor="#4A5568" keyboardType="phone-pad" />

          <Text style={styles.label}>Email Address *</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Enter your email" placeholderTextColor="#4A5568" keyboardType="email-address" autoCapitalize="none" />

          {/* Skills */}
          <Text style={styles.label}>Your Skills & Specialization *</Text>
          <View style={styles.skillsGrid}>
            {SKILLS.map(skill => {
              const selected = selectedSkills.includes(skill.value);
              return (
                <Pressable key={skill.value}
                  style={[styles.skillBtn, { backgroundColor: selected ? skill.color + '22' : '#111827', borderColor: selected ? skill.color + 'CC' : '#1F2A3A' }]}
                  onPress={() => toggleSkill(skill.value)}>
                  <MaterialCommunityIcons name={skill.icon as any} size={22} color={selected ? skill.color : '#4A5568'} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.skillBtnLabel, { color: selected ? skill.color : '#8B9BB4' }]}>{skill.label}</Text>
                    <Text style={styles.skillBtnDesc}>{skill.desc}</Text>
                  </View>
                  {selected && <Feather name="check" size={16} color={skill.color} />}
                </Pressable>
              );
            })}
          </View>

          {/* Certification Upload */}
          <Text style={styles.label}>Certification Document *</Text>
          <View style={styles.certContainer}>
            <Text style={styles.certInfo}>Upload your professional certification (PDF or image). This is required to be verified.</Text>

            {/* Mode toggle */}
            <View style={styles.certModeRow}>
              <Pressable style={[styles.certModeBtn, certMode === 'upload' && styles.certModeBtnActive]} onPress={() => setCertMode('upload')}>
                <Feather name="upload" size={14} color={certMode === 'upload' ? '#3B82F6' : '#8B9BB4'} />
                <Text style={[styles.certModeText, certMode === 'upload' && { color: '#3B82F6' }]}>Upload File</Text>
              </Pressable>
              <Pressable style={[styles.certModeBtn, certMode === 'url' && styles.certModeBtnActive]} onPress={() => setCertMode('url')}>
                <Feather name="link" size={14} color={certMode === 'url' ? '#3B82F6' : '#8B9BB4'} />
                <Text style={[styles.certModeText, certMode === 'url' && { color: '#3B82F6' }]}>Enter URL</Text>
              </Pressable>
            </View>

            {certMode === 'upload' ? (
              <Pressable style={[styles.uploadDocBtn, certDocName && styles.uploadDocBtnDone]} onPress={pickDocument}>
                <MaterialCommunityIcons name={certDocName ? 'file-check' : 'file-upload'} size={22} color={certDocName ? '#10B981' : '#3B82F6'} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.uploadDocBtnText, { color: certDocName ? '#10B981' : '#3B82F6' }]}>
                    {certDocName ? certDocName : 'Select certification file'}
                  </Text>
                  <Text style={styles.uploadDocBtnSub}>PDF or image (license, certificate, ID)</Text>
                </View>
                {certDocName && <Feather name="check-circle" size={18} color="#10B981" />}
              </Pressable>
            ) : (
              <View>
                <TextInput
                  style={styles.input}
                  value={certUrl}
                  onChangeText={setCertUrl}
                  placeholder="https://yourdomain.com/certificate.pdf"
                  placeholderTextColor="#4A5568"
                  autoCapitalize="none"
                  keyboardType="url"
                />
                {certUrl.length > 0 && (
                  <View style={styles.urlValidRow}>
                    <Feather name={certUrl.startsWith('http') ? 'check-circle' : 'alert-circle'} size={14} color={certUrl.startsWith('http') ? '#10B981' : '#F59E0B'} />
                    <Text style={[styles.urlValidText, { color: certUrl.startsWith('http') ? '#10B981' : '#F59E0B' }]}>
                      {certUrl.startsWith('http') ? 'Valid URL format' : 'URL should start with https://'}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Verification status preview */}
          <View style={[styles.verificationPreview, { borderColor: getProofDocUrl() && selectedSkills.length > 0 ? '#10B98155' : '#F59E0B55', backgroundColor: getProofDocUrl() && selectedSkills.length > 0 ? '#10B98111' : '#F59E0B11' }]}>
            <MaterialCommunityIcons name={getProofDocUrl() && selectedSkills.length > 0 ? 'shield-check' : 'shield-alert'} size={18} color={getProofDocUrl() && selectedSkills.length > 0 ? '#10B981' : '#F59E0B'} />
            <Text style={[styles.verificationPreviewText, { color: getProofDocUrl() && selectedSkills.length > 0 ? '#10B981' : '#F59E0B' }]}>
              {getProofDocUrl() && selectedSkills.length > 0
                ? 'Profile will be verified — you will receive emergency SMS alerts'
                : 'Add skills + certification to get verified status'}
            </Text>
          </View>

          {/* Location */}
          <Text style={styles.label}>GPS Location (for nearby matching)</Text>
          <Pressable style={styles.locationBtn} onPress={getLocation} disabled={locLoading}>
            {locLoading ? <ActivityIndicator size="small" color="#10B981" /> : <Feather name="map-pin" size={18} color={location ? '#10B981' : '#8B9BB4'} />}
            <Text style={[styles.locationText, { color: location ? '#10B981' : '#8B9BB4' }]}>
              {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : 'Detect Location'}
            </Text>
            {location && <Feather name="check" size={16} color="#10B981" />}
          </Pressable>

          <Pressable style={[styles.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
            {submitting ? <ActivityIndicator size="small" color="#fff" /> : (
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
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 16,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A',
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  content: { padding: 20, gap: 4 },
  infoBanner: { flexDirection: 'row', gap: 12, backgroundColor: '#3B82F622', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#3B82F633', alignItems: 'flex-start', marginBottom: 8 },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', color: '#8B9BB4', lineHeight: 19 },
  label: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4', marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: '#111827', borderRadius: 12, padding: 14, color: '#F0F4FF', fontFamily: 'Inter_400Regular', fontSize: 15, borderWidth: 1, borderColor: '#1F2A3A' },
  skillsGrid: { gap: 8 },
  skillBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5 },
  skillBtnLabel: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  skillBtnDesc: { fontSize: 11, fontFamily: 'Inter_400Regular', color: '#4A5568', marginTop: 1 },
  certContainer: { backgroundColor: '#111827', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#1F2A3A', gap: 12 },
  certInfo: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#8B9BB4', lineHeight: 18 },
  certModeRow: { flexDirection: 'row', gap: 8 },
  certModeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#1F2A3A' },
  certModeBtnActive: { backgroundColor: '#3B82F622', borderWidth: 1, borderColor: '#3B82F644' },
  certModeText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4' },
  uploadDocBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#3B82F611', borderRadius: 12, padding: 16, borderWidth: 1.5, borderColor: '#3B82F644', borderStyle: 'dashed' },
  uploadDocBtnDone: { backgroundColor: '#10B98111', borderColor: '#10B98155' },
  uploadDocBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  uploadDocBtnSub: { fontSize: 11, fontFamily: 'Inter_400Regular', color: '#4A5568', marginTop: 2 },
  urlValidRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  urlValidText: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  verificationPreview: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 14, borderWidth: 1, marginTop: 4 },
  verificationPreviewText: { flex: 1, fontSize: 13, fontFamily: 'Inter_500Medium', lineHeight: 18 },
  locationBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#111827', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#1F2A3A' },
  locationText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#3B82F6', borderRadius: 16, paddingVertical: 18, marginTop: 24, shadowColor: '#3B82F6', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  submitBtnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
});
