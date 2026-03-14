import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Linking,
  ActivityIndicator, Platform, Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import Colors from '@/constants/colors';
import { useApp, Emergency } from '@/context/AppContext';
import { EmergencyTypeBadge } from '@/components/EmergencyTypeBadge';
import { StatusBadge } from '@/components/StatusBadge';

export default function EmergencyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { emergencies, currentVolunteerId, acceptTask, tasks } = useApp();
  const [emergency, setEmergency] = useState<Emergency | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;

  useEffect(() => {
    const found = emergencies.find(e => e.id === parseInt(id));
    setEmergency(found || null);
  }, [id, emergencies]);

  useEffect(() => {
    return () => { sound?.unloadAsync(); };
  }, [sound]);

  const playVoiceNote = async () => {
    if (!emergency?.voiceNoteUrl) return;
    try {
      if (sound) {
        if (isPlaying) {
          await sound.pauseAsync();
          setIsPlaying(false);
        } else {
          await sound.playAsync();
          setIsPlaying(true);
        }
      } else {
        const { sound: newSound } = await Audio.Sound.createAsync({ uri: emergency.voiceNoteUrl });
        setSound(newSound);
        await newSound.playAsync();
        setIsPlaying(true);
        newSound.setOnPlaybackStatusUpdate(status => {
          if (status.isLoaded && status.didJustFinish) setIsPlaying(false);
        });
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to play voice note');
    }
  };

  const openMaps = () => {
    if (!emergency) return;
    const lat = emergency.latitude;
    const lng = emergency.longitude;
    const label = encodeURIComponent(`Emergency #${emergency.id}`);
    const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.open(googleUrl, '_blank');
      return;
    }
    const nativeUrl = Platform.OS === 'ios'
      ? `maps://app?daddr=${lat},${lng}&dirflg=d`
      : `google.navigation:q=${lat},${lng}&mode=d`;
    Linking.openURL(nativeUrl).catch(() => Linking.openURL(googleUrl));
  };

  const handleAccept = async () => {
    if (!currentVolunteerId || !emergency) return;
    setAccepting(true);
    try {
      await acceptTask(emergency.id, currentVolunteerId);
      Alert.alert('Task Accepted', 'You have accepted this emergency. Navigate to the location to help.');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to accept task');
    } finally {
      setAccepting(false);
    }
  };

  const isMyTask = tasks.find(t => t.emergencyId === emergency?.id && t.status === 'active');

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString();
  };

  if (!emergency) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#E63946" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Emergency #{emergency.id}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Type & Status */}
          <View style={styles.badgeRow}>
            <EmergencyTypeBadge type={emergency.emergencyType} />
            <StatusBadge status={emergency.status} />
          </View>

          {/* AI Verification */}
          <View style={[styles.verificationCard, { backgroundColor: emergency.aiVerified ? '#10B98122' : '#F59E0B22', borderColor: emergency.aiVerified ? '#10B98144' : '#F59E0B44' }]}>
            <MaterialCommunityIcons
              name={emergency.aiVerified ? 'shield-check' : 'shield-alert'}
              size={20}
              color={emergency.aiVerified ? '#10B981' : '#F59E0B'}
            />
            <Text style={[styles.verificationText, { color: emergency.aiVerified ? '#10B981' : '#F59E0B' }]}>
              {emergency.aiLabel || (emergency.aiVerified ? 'Verified Emergency' : 'Suspicious Report')}
            </Text>
          </View>

          {/* Description */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Description</Text>
            <Text style={styles.description}>{emergency.description}</Text>
          </View>

          {/* Reporter Info */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Reporter</Text>
            <View style={styles.infoRow}>
              <Feather name="user" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>{emergency.reporterName}</Text>
            </View>
            <Pressable style={styles.infoRow} onPress={() => Linking.openURL(`tel:${emergency.reporterPhone}`)}>
              <Feather name="phone" size={16} color="#3B82F6" />
              <Text style={[styles.infoText, { color: '#3B82F6' }]}>{emergency.reporterPhone}</Text>
            </Pressable>
            <View style={styles.infoRow}>
              <Feather name="clock" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>{formatTime(emergency.createdAt)}</Text>
            </View>
          </View>

          {/* Location */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Location</Text>
            <View style={styles.infoRow}>
              <Feather name="map-pin" size={16} color="#8B9BB4" />
              <Text style={styles.infoText}>{emergency.latitude.toFixed(6)}, {emergency.longitude.toFixed(6)}</Text>
            </View>
            <Pressable style={styles.navigateBtn} onPress={openMaps}>
              <Feather name="navigation" size={16} color="#fff" />
              <Text style={styles.navigateBtnText}>Navigate to Location</Text>
            </Pressable>
          </View>

          {/* Voice Note */}
          {emergency.voiceNoteUrl && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Voice Note</Text>
              <View style={styles.voiceRow}>
                <Pressable style={styles.playBtn} onPress={playVoiceNote}>
                  <Feather name={isPlaying ? 'pause' : 'play'} size={18} color="#fff" />
                </Pressable>
                <Text style={styles.voiceText}>{isPlaying ? 'Playing...' : 'Tap to play voice message'}</Text>
              </View>
            </View>
          )}

          {/* Accept Task */}
          {currentVolunteerId && emergency.status !== 'completed' && (
            <View style={styles.actionSection}>
              {isMyTask ? (
                <View style={styles.acceptedBanner}>
                  <Feather name="check-circle" size={20} color="#10B981" />
                  <Text style={styles.acceptedText}>You are responding to this emergency</Text>
                </View>
              ) : (
                <Pressable style={styles.acceptBtn} onPress={handleAccept} disabled={accepting}>
                  {accepting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="hand-okay" size={20} color="#fff" />
                      <Text style={styles.acceptBtnText}>Accept Emergency Task</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  centered: { alignItems: 'center', justifyContent: 'center' },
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
  content: { padding: 16, gap: 12 },
  badgeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  verificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  verificationText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 10,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    color: '#8B9BB4',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: '#F0F4FF',
    lineHeight: 22,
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
  navigateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  navigateBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: '#fff',
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E63946',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  actionSection: { marginTop: 8 },
  acceptedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#10B98122',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#10B98133',
  },
  acceptedText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: '#10B981',
  },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#E63946',
    borderRadius: 16,
    paddingVertical: 18,
    shadowColor: '#E63946',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  acceptBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: '#fff',
  },
});
