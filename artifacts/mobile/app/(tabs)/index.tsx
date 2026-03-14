import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  RefreshControl, useColorScheme, Platform, FlatList,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSpring, Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { EmergencyCard } from '@/components/EmergencyCard';

const SAFETY_TIPS = [
  { icon: 'water-off', text: 'In flood: Move to higher ground immediately', type: 'flood' },
  { icon: 'fire-extinguisher', text: 'In fire: Stay low, use exits, call 911', type: 'fire' },
  { icon: 'heart-pulse', text: 'Medical: Keep victim still, monitor breathing', type: 'medical' },
  { icon: 'lifebuoy', text: 'Rescue: Never enter danger zone alone', type: 'rescue' },
];

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { emergencies, refreshEmergencies } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);

  const sosScale = useSharedValue(1);
  const sosOpacity = useSharedValue(1);

  useEffect(() => {
    sosScale.value = withRepeat(
      withTiming(1.08, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    sosOpacity.value = withRepeat(
      withTiming(0.7, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const sosRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sosScale.value }],
    opacity: sosOpacity.value,
  }));

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshEmergencies();
    setRefreshing(false);
  };

  const handleSOS = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/emergency/report');
  };

  const activeEmergencies = emergencies.filter(e => e.status !== 'completed').slice(0, 5);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  return (
    <View style={[styles.container, { backgroundColor: isDark ? Colors.dark.background : '#0A0E1A' }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 + bottomPad }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E63946" />}
      >
        {/* Header */}
        <LinearGradient
          colors={['#0A0E1A', '#111827']}
          style={[styles.header, { paddingTop: topPad + 20 }]}
        >
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.headerTitle}>Crisis Response</Text>
              <Text style={styles.headerSub}>Community Safety Network</Text>
            </View>
            <Pressable onPress={() => router.push('/map')} style={styles.mapBtn}>
              <Feather name="map" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{emergencies.filter(e => e.status === 'pending').length}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: Colors.status.in_progress }]}>{emergencies.filter(e => e.status === 'in_progress').length}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: Colors.status.completed }]}>{emergencies.filter(e => e.status === 'completed').length}</Text>
              <Text style={styles.statLabel}>Resolved</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.content}>
          {/* SOS Button */}
          <View style={styles.sosSection}>
            <Text style={styles.sectionTitle}>Emergency SOS</Text>
            <Text style={styles.sectionSub}>Press for immediate help</Text>

            <View style={styles.sosWrapper}>
              <Animated.View style={[styles.sosRing, sosRingStyle]} />
              <Pressable onPress={handleSOS} style={styles.sosBtn}>
                <Text style={styles.sosBtnText}>SOS</Text>
                <Text style={styles.sosBtnSub}>Report Emergency</Text>
              </Pressable>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.quickActions}>
            <Pressable
              style={[styles.actionCard, { backgroundColor: '#E6394622' }]}
              onPress={() => router.push('/emergency/report')}
            >
              <MaterialCommunityIcons name="alert-circle" size={28} color="#E63946" />
              <Text style={[styles.actionLabel, { color: '#E63946' }]}>Report</Text>
            </Pressable>
            <Pressable
              style={[styles.actionCard, { backgroundColor: '#3B82F622' }]}
              onPress={() => router.push('/volunteer/register')}
            >
              <MaterialCommunityIcons name="account-heart" size={28} color="#3B82F6" />
              <Text style={[styles.actionLabel, { color: '#3B82F6' }]}>Volunteer</Text>
            </Pressable>
            <Pressable
              style={[styles.actionCard, { backgroundColor: '#10B98122' }]}
              onPress={() => router.push('/map')}
            >
              <MaterialCommunityIcons name="map-marker-radius" size={28} color="#10B981" />
              <Text style={[styles.actionLabel, { color: '#10B981' }]}>Live Map</Text>
            </Pressable>
            <Pressable
              style={[styles.actionCard, { backgroundColor: '#8B5CF622' }]}
              onPress={() => router.push('/(tabs)/alerts')}
            >
              <MaterialCommunityIcons name="bell-ring" size={28} color="#8B5CF6" />
              <Text style={[styles.actionLabel, { color: '#8B5CF6' }]}>Alerts</Text>
            </Pressable>
          </View>

          {/* Active Emergencies */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active Emergencies</Text>
              <Pressable onPress={() => router.push('/(tabs)/alerts')}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            {activeEmergencies.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="check-circle" size={40} color={Colors.status.completed} />
                <Text style={styles.emptyText}>No active emergencies</Text>
                <Text style={styles.emptySubtext}>Community is safe</Text>
              </View>
            ) : (
              activeEmergencies.map(e => (
                <EmergencyCard
                  key={e.id}
                  emergency={e}
                  onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(e.id) } })}
                />
              ))
            )}
          </View>

          {/* Safety Tips */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Safety Tips</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {SAFETY_TIPS.map((tip, i) => (
                <View key={i} style={[styles.tipCard, { backgroundColor: (Colors.emergency as any)[tip.type] + '22', borderColor: (Colors.emergency as any)[tip.type] + '44' }]}>
                  <MaterialCommunityIcons name={tip.icon as any} size={24} color={(Colors.emergency as any)[tip.type]} />
                  <Text style={[styles.tipText, { color: Colors.dark.text }]}>{tip.text}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 24 },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 2,
  },
  mapBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1F2A3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1F2A3A',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
    color: '#F59E0B',
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 2,
  },
  content: { padding: 20 },
  sosSection: { alignItems: 'center', marginBottom: 28 },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginBottom: 20,
  },
  sosWrapper: {
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#E6394633',
  },
  sosBtn: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#E63946',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E63946',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  sosBtnText: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  sosBtnSub: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  actionCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  actionLabel: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  section: { marginBottom: 28 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  seeAll: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: '#3B82F6',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
    backgroundColor: '#111827',
    borderRadius: 16,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#F0F4FF',
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  tipCard: {
    width: 180,
    borderRadius: 14,
    padding: 16,
    marginRight: 12,
    gap: 10,
    borderWidth: 1,
  },
  tipText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 19,
  },
});
