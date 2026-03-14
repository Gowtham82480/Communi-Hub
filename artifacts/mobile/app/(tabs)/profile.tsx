import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, useColorScheme, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { useApp, Volunteer } from '@/context/AppContext';
import { SkillBadge } from '@/components/SkillBadge';

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const insets = useSafeAreaInsets();
  const { currentVolunteerId, volunteers, setCurrentVolunteerId, tasks } = useApp();
  const [volunteer, setVolunteer] = useState<Volunteer | null>(null);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  useEffect(() => {
    if (currentVolunteerId) {
      const v = volunteers.find(v => v.id === currentVolunteerId);
      setVolunteer(v || null);
    }
  }, [currentVolunteerId, volunteers]);

  const myTasks = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed').length;

  const verificationColor = {
    verified: '#10B981',
    pending: '#F59E0B',
    suspicious: '#E63946',
  };

  const handleLogout = async () => {
    await setCurrentVolunteerId(null);
  };

  if (!currentVolunteerId || !volunteer) {
    return (
      <View style={[styles.container, { backgroundColor: '#0A0E1A' }]}>
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <View style={styles.guestView}>
          <MaterialCommunityIcons name="account-circle" size={80} color="#1F2A3A" />
          <Text style={styles.guestTitle}>No Profile</Text>
          <Text style={styles.guestSub}>Register as a volunteer to see your profile and manage tasks</Text>
          <Pressable style={styles.registerBtn} onPress={() => router.push('/volunteer/register')}>
            <MaterialCommunityIcons name="account-plus" size={18} color="#fff" />
            <Text style={styles.registerBtnText}>Register as Volunteer</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: '#0A0E1A' }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 + bottomPad }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.heroSection, { paddingTop: topPad + 24 }]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{volunteer.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}</Text>
          </View>
          <Text style={styles.name}>{volunteer.name}</Text>
          <Text style={styles.email}>{volunteer.email}</Text>

          <View style={[styles.verificationBadge, { backgroundColor: verificationColor[volunteer.verificationStatus] + '22' }]}>
            <MaterialCommunityIcons
              name={volunteer.verificationStatus === 'verified' ? 'shield-check' : volunteer.verificationStatus === 'suspicious' ? 'shield-alert' : 'shield-half-full'}
              size={14}
              color={verificationColor[volunteer.verificationStatus]}
            />
            <Text style={[styles.verificationText, { color: verificationColor[volunteer.verificationStatus] }]}>
              {volunteer.verificationStatus.charAt(0).toUpperCase() + volunteer.verificationStatus.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{myTasks}</Text>
              <Text style={styles.statLabel}>Total Tasks</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: '#10B981' }]}>{completed}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: '#F59E0B' }]}>{myTasks - completed}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
          </View>

          {/* Info Card */}
          <View style={styles.infoCard}>
            <Text style={styles.cardTitle}>Contact Info</Text>
            <View style={styles.infoRow}>
              <Feather name="phone" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>{volunteer.phone}</Text>
            </View>
            <View style={styles.infoRow}>
              <Feather name="mail" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>{volunteer.email}</Text>
            </View>
            <View style={styles.infoRow}>
              <Feather name="map-pin" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>
                {volunteer.latitude && volunteer.longitude
                  ? `${Number(volunteer.latitude).toFixed(4)}, ${Number(volunteer.longitude).toFixed(4)}`
                  : 'Location not set'}
              </Text>
            </View>
          </View>

          {/* Skills */}
          <View style={styles.infoCard}>
            <Text style={styles.cardTitle}>My Skills</Text>
            <View style={styles.skillsWrap}>
              {volunteer.skills.map(skill => (
                <SkillBadge key={skill} skill={skill as any} selected />
              ))}
            </View>
          </View>

          {/* Availability */}
          <View style={styles.infoCard}>
            <View style={styles.availRow}>
              <View>
                <Text style={styles.cardTitle}>Status</Text>
                <Text style={styles.availSub}>{volunteer.isAvailable ? 'Available for tasks' : 'Not available'}</Text>
              </View>
              <View style={[styles.statusDot, { backgroundColor: volunteer.isAvailable ? '#10B981' : '#E63946' }]} />
            </View>
          </View>

          {/* Logout */}
          <Pressable style={styles.logoutBtn} onPress={handleLogout}>
            <Feather name="log-out" size={18} color="#E63946" />
            <Text style={styles.logoutText}>Remove Profile</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#1F2A3A',
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  heroSection: {
    backgroundColor: '#111827',
    alignItems: 'center',
    paddingBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2A3A',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E6394622',
    borderWidth: 2,
    borderColor: '#E63946',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    color: '#E63946',
  },
  name: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  email: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 4,
    marginBottom: 12,
  },
  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  verificationText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  content: { padding: 16 },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  statNum: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 4,
    textAlign: 'center',
  },
  infoCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: '#F0F4FF',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  skillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  availRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  availSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 2,
  },
  statusDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#E6394611',
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E6394633',
  },
  logoutText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: '#E63946',
  },
  guestView: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  guestTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  guestSub: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    textAlign: 'center',
    lineHeight: 22,
  },
  registerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#3B82F6',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  registerBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#fff',
  },
});
