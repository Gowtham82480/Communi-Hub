import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Linking,
  ActivityIndicator, Platform, Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing,
} from 'react-native-reanimated';
import Colors from '@/constants/colors';
import { useApp, Emergency } from '@/context/AppContext';
import { EmergencyTypeBadge } from '@/components/EmergencyTypeBadge';
import { StatusBadge } from '@/components/StatusBadge';

const isWeb = Platform.OS === 'web';

function fmt(secs: number) {
  if (!secs || !isFinite(secs)) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function VoicePlayer({ uri }: { uri: string }) {
  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const barAnim = useSharedValue(1);
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: barAnim.value }] }));

  useEffect(() => {
    if (status.playing) {
      barAnim.value = withRepeat(withTiming(0.3, { duration: 300, easing: Easing.inOut(Easing.ease) }), -1, true);
    } else {
      barAnim.value = withTiming(1);
    }
  }, [status.playing]);

  const progress = status.duration && status.duration > 0
    ? Math.min((status.currentTime ?? 0) / status.duration, 1)
    : 0;

  const handleSeek = (frac: number) => {
    if (!status.duration) return;
    player.seekTo(frac * status.duration);
  };

  const togglePlay = async () => {
    try {
      if (status.playing) {
        player.pause();
      } else {
        player.play();
      }
    } catch (e) {
      Alert.alert('Playback Error', 'Could not play voice message. The file may have expired.');
    }
  };

  return (
    <View style={voiceStyles.playerCard}>
      <View style={voiceStyles.sosLabel}>
        <MaterialCommunityIcons name="message-alert" size={14} color="#E63946" />
        <Text style={voiceStyles.sosLabelText}>Reporter's Voice Message (SOS)</Text>
      </View>

      <View style={voiceStyles.controls}>
        {/* Play / Pause */}
        <Pressable style={[voiceStyles.playBtn, status.playing && voiceStyles.playBtnActive]} onPress={togglePlay}>
          {status.isBuffering
            ? <ActivityIndicator size="small" color="#fff" />
            : <Feather name={status.playing ? 'pause' : 'play'} size={22} color="#fff" />}
        </Pressable>

        {/* Waveform bars */}
        <View style={voiceStyles.waveform}>
          {Array.from({ length: 24 }).map((_, i) => {
            const filled = progress > 0 && i / 24 < progress;
            const heights = [10, 14, 18, 12, 22, 16, 8, 20, 14, 18, 10, 22, 16, 12, 20, 14, 18, 8, 22, 16, 10, 14, 20, 12];
            return (
              <Animated.View key={i} style={[voiceStyles.bar, barStyle, {
                height: heights[i],
                backgroundColor: filled ? '#E63946' : status.playing ? '#E6394655' : '#2D3748',
              }]} />
            );
          })}
        </View>

        {/* Duration */}
        <Text style={voiceStyles.time}>{fmt(status.currentTime ?? 0)} / {fmt(status.duration ?? 0)}</Text>
      </View>

      {/* Progress track — tappable */}
      <View
        style={voiceStyles.track}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => {
          const { locationX, target } = e.nativeEvent;
          e.target.measure((_: any, __: any, width: number) => {
            handleSeek(Math.max(0, Math.min(1, locationX / width)));
          });
        }}
      >
        <View style={voiceStyles.trackFill}>
          <View style={[voiceStyles.trackProgress, { flex: progress }]} />
          <View style={{ flex: 1 - progress }} />
        </View>
        <View style={[voiceStyles.scrubber, { left: `${progress * 100}%` as any }]} />
      </View>

      <Text style={voiceStyles.hint}>
        {status.playing ? 'Playing \u2014 tap to pause' : "Tap play to hear the reporter\u2019s voice message"}
      </Text>
    </View>
  );
}

export default function EmergencyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { emergencies, currentVolunteerId, acceptTask, tasks } = useApp();
  const [emergency, setEmergency] = useState<Emergency | null>(null);
  const [accepting, setAccepting] = useState(false);

  const topPad = isWeb ? 67 : insets.top;

  useEffect(() => {
    const found = emergencies.find(e => e.id === parseInt(id));
    setEmergency(found || null);
  }, [id, emergencies]);

  const openMaps = () => {
    if (!emergency) return;
    const { latitude: lat, longitude: lng } = emergency;
    const label = encodeURIComponent(`Emergency #${emergency.id}`);
    const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
    if (isWeb) { window.open(googleUrl, '_blank'); return; }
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
    } finally { setAccepting(false); }
  };

  const isMyTask = tasks.find(t => t.emergencyId === emergency?.id && t.status === 'active');
  const formatTime = (dateStr: string) => new Date(dateStr).toLocaleString();

  if (!emergency) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#E63946" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Emergency #{emergency.id}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.badgeRow}>
            <EmergencyTypeBadge type={emergency.emergencyType} />
            <StatusBadge status={emergency.status} />
          </View>

          {/* AI Verification */}
          <View style={[styles.verificationCard, {
            backgroundColor: emergency.aiVerified ? '#10B98122' : '#F59E0B22',
            borderColor: emergency.aiVerified ? '#10B98144' : '#F59E0B44',
          }]}>
            <MaterialCommunityIcons
              name={emergency.aiVerified ? 'shield-check' : 'shield-alert'}
              size={20}
              color={emergency.aiVerified ? '#10B981' : '#F59E0B'}
            />
            <Text style={[styles.verificationText, { color: emergency.aiVerified ? '#10B981' : '#F59E0B' }]}>
              {emergency.aiLabel || (emergency.aiVerified ? 'Verified Emergency' : 'Suspicious Report')}
            </Text>
          </View>

          {/* Voice Note — prominent above description if present */}
          {emergency.voiceNoteUrl && (
            <VoicePlayer uri={emergency.voiceNoteUrl} />
          )}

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
                  {accepting ? <ActivityIndicator size="small" color="#fff" /> : (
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
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 16,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  content: { padding: 16, gap: 12 },
  badgeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  verificationCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 12, borderRadius: 12, borderWidth: 1,
  },
  verificationText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  card: {
    backgroundColor: '#111827', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#1F2A3A', gap: 10,
  },
  cardTitle: {
    fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#8B9BB4',
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  description: { fontSize: 15, fontFamily: 'Inter_400Regular', color: '#F0F4FF', lineHeight: 22 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  navigateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#10B981', borderRadius: 12, paddingVertical: 12, marginTop: 4,
  },
  navigateBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold', color: '#fff' },
  actionSection: { marginTop: 8 },
  acceptedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#10B98122', padding: 16, borderRadius: 14,
    borderWidth: 1, borderColor: '#10B98133',
  },
  acceptedText: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: '#10B981' },
  acceptBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#E63946', borderRadius: 16, paddingVertical: 18,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  acceptBtnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
});

const voiceStyles = StyleSheet.create({
  playerCard: {
    backgroundColor: '#111827', borderRadius: 16, padding: 16,
    borderWidth: 1.5, borderColor: '#E6394644', gap: 12,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 12,
  },
  sosLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sosLabelText: { fontSize: 12, fontFamily: 'Inter_600SemiBold', color: '#E63946', textTransform: 'uppercase', letterSpacing: 0.5 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBtn: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#E63946',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 8, elevation: 6,
  },
  playBtnActive: { backgroundColor: '#C0313B' },
  waveform: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 28 },
  bar: { width: 3, borderRadius: 2 },
  time: { fontSize: 12, fontFamily: 'Inter_500Medium', color: '#8B9BB4', minWidth: 70, textAlign: 'right' },
  track: { height: 20, justifyContent: 'center', position: 'relative' },
  trackFill: {
    height: 4, borderRadius: 2, backgroundColor: '#1F2A3A',
    flexDirection: 'row', overflow: 'hidden',
  },
  trackProgress: { backgroundColor: '#E63946' },
  scrubber: {
    position: 'absolute', width: 14, height: 14, borderRadius: 7,
    backgroundColor: '#E63946', top: 3, marginLeft: -7,
    shadowColor: '#E63946', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.6, shadowRadius: 4,
  },
  hint: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#4A5568', textAlign: 'center' },
});
