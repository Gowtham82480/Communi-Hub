import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, FlatList,
  RefreshControl, useColorScheme, Platform, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp, Emergency } from '@/context/AppContext';
import { EmergencyTypeBadge } from '@/components/EmergencyTypeBadge';
import { StatusBadge } from '@/components/StatusBadge';

const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`
  : '/api';

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { currentVolunteerId, emergencies, volunteers, tasks, refreshEmergencies, refreshTasks, acceptTask, completeTask } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyEmergencies, setNearbyEmergencies] = useState<(Emergency & { distanceKm: number })[]>([]);
  const [nearbyVolunteers, setNearbyVolunteers] = useState(0);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  const myActiveTasks = tasks.filter(t => t.status === 'active');
  const myCompletedTasks = tasks.filter(t => t.status === 'completed');

  useEffect(() => {
    getLocation();
  }, []);

  useEffect(() => {
    if (userLocation) {
      const nearby = emergencies
        .filter(e => e.status !== 'completed')
        .map(e => ({
          ...e,
          distanceKm: haversine(userLocation.lat, userLocation.lng, e.latitude, e.longitude),
        }))
        .filter(e => e.distanceKm <= 50)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      setNearbyEmergencies(nearby);

      const nearVols = volunteers.filter(v => {
        if (!v.latitude || !v.longitude) return false;
        return haversine(userLocation.lat, userLocation.lng, v.latitude, v.longitude) <= 10;
      });
      setNearbyVolunteers(nearVols.length);
    }
  }, [userLocation, emergencies, volunteers]);

  const getLocation = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const loc = await Location.getCurrentPositionAsync({});
        setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      }
    } catch (e) {
      console.error('Location error:', e);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshEmergencies(), refreshTasks()]);
    setRefreshing(false);
  };

  const handleAccept = async (emergencyId: number) => {
    if (!currentVolunteerId) {
      router.push('/volunteer/register');
      return;
    }
    setActionLoading(emergencyId);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await acceptTask(emergencyId, currentVolunteerId);
    } catch (e: any) {
      console.error(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleComplete = async (taskId: number) => {
    setActionLoading(taskId);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await completeTask(taskId);
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(null);
    }
  };

  const isMyTask = (emergencyId: number) => tasks.find(t => t.emergencyId === emergencyId && t.status === 'active');

  if (!currentVolunteerId) {
    return (
      <View style={[styles.container, { backgroundColor: '#0A0E1A' }]}>
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Text style={styles.headerTitle}>Volunteer Dashboard</Text>
        </View>
        <View style={styles.notRegisted}>
          <MaterialCommunityIcons name="account-heart" size={64} color="#3B82F6" />
          <Text style={styles.notRegisteredTitle}>Not Registered</Text>
          <Text style={styles.notRegisteredSub}>Register as a volunteer to accept emergency tasks and help your community</Text>
          <Pressable style={styles.registerBtn} onPress={() => router.push('/volunteer/register')}>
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E63946" />}
      >
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Text style={styles.headerTitle}>Dashboard</Text>
          <Text style={styles.headerSub}>Volunteer ID #{currentVolunteerId}</Text>
        </View>

        <View style={styles.content}>
          {/* Stats */}
          <View style={styles.statsGrid}>
            <View style={[styles.statBox, { backgroundColor: '#E6394622' }]}>
              <Text style={[styles.statNum, { color: '#E63946' }]}>{nearbyEmergencies.length}</Text>
              <Text style={styles.statLabel}>Nearby Emergencies</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: '#3B82F622' }]}>
              <Text style={[styles.statNum, { color: '#3B82F6' }]}>{nearbyVolunteers}</Text>
              <Text style={styles.statLabel}>Volunteers Near You</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: '#F59E0B22' }]}>
              <Text style={[styles.statNum, { color: '#F59E0B' }]}>{myActiveTasks.length}</Text>
              <Text style={styles.statLabel}>Active Tasks</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: '#10B98122' }]}>
              <Text style={[styles.statNum, { color: '#10B981' }]}>{myCompletedTasks.length}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
          </View>

          {/* Active Tasks */}
          {myActiveTasks.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>My Active Tasks</Text>
              {myActiveTasks.map(task => (
                <View key={task.id} style={styles.taskCard}>
                  {task.emergency && (
                    <>
                      <View style={styles.taskHeader}>
                        <EmergencyTypeBadge type={task.emergency.emergencyType} />
                        <StatusBadge status="in_progress" size="sm" />
                      </View>
                      <Text style={styles.taskDesc}>{task.emergency.description}</Text>
                      <View style={styles.taskMeta}>
                        <Feather name="map-pin" size={12} color="#8B9BB4" />
                        <Text style={styles.taskMetaText}>{task.emergency.reporterName}</Text>
                      </View>
                    </>
                  )}
                  <Pressable
                    style={styles.completeBtn}
                    onPress={() => handleComplete(task.id)}
                    disabled={actionLoading === task.id}
                  >
                    {actionLoading === task.id ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Feather name="check-circle" size={16} color="#fff" />
                        <Text style={styles.completeBtnText}>Mark Completed</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {/* People Needing Help */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>People Needing Help Near You</Text>
            {nearbyEmergencies.length === 0 ? (
              <View style={styles.emptyNearby}>
                <MaterialCommunityIcons name="map-marker-check" size={40} color={Colors.status.completed} />
                <Text style={styles.emptyNearbyText}>No emergencies nearby</Text>
              </View>
            ) : (
              nearbyEmergencies.map(emergency => {
                const existingTask = isMyTask(emergency.id);
                return (
                  <View key={emergency.id} style={styles.nearbyCard}>
                    <View style={styles.nearbyHeader}>
                      <EmergencyTypeBadge type={emergency.emergencyType} />
                      <View style={styles.distanceBadge}>
                        <Feather name="navigation" size={12} color="#10B981" />
                        <Text style={styles.distanceText}>{emergency.distanceKm.toFixed(1)} km</Text>
                      </View>
                    </View>

                    <Text style={styles.nearbyDesc} numberOfLines={2}>{emergency.description}</Text>

                    <View style={styles.nearbyMeta}>
                      <Feather name="user" size={12} color="#8B9BB4" />
                      <Text style={styles.nearbyMetaText}>{emergency.reporterName}</Text>
                      <Feather name="phone" size={12} color="#8B9BB4" />
                      <Text style={styles.nearbyMetaText}>{emergency.reporterPhone}</Text>
                    </View>

                    <StatusBadge status={emergency.status} size="sm" />

                    {!existingTask && emergency.status !== 'completed' && (
                      <Pressable
                        style={styles.acceptBtn}
                        onPress={() => handleAccept(emergency.id)}
                        disabled={actionLoading === emergency.id}
                      >
                        {actionLoading === emergency.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <Feather name="check" size={16} color="#fff" />
                            <Text style={styles.acceptBtnText}>Accept Task</Text>
                          </>
                        )}
                      </Pressable>
                    )}

                    {existingTask && (
                      <View style={styles.taskTaken}>
                        <Feather name="check-circle" size={14} color="#10B981" />
                        <Text style={styles.taskTakenText}>Task Accepted</Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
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
  headerSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 2,
  },
  content: { padding: 16 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statBox: {
    flex: 1,
    minWidth: '45%',
    borderRadius: 14,
    padding: 16,
  },
  statNum: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    marginTop: 4,
  },
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
    marginBottom: 12,
  },
  taskCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 10,
    marginBottom: 10,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskDesc: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#F0F4FF',
    lineHeight: 20,
  },
  taskMeta: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  taskMetaText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 4,
  },
  completeBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: '#fff',
  },
  emptyNearby: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 10,
    backgroundColor: '#111827',
    borderRadius: 14,
  },
  emptyNearbyText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    color: '#8B9BB4',
  },
  nearbyCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 10,
    marginBottom: 10,
  },
  nearbyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B98122',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  distanceText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    color: '#10B981',
  },
  nearbyDesc: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#F0F4FF',
    lineHeight: 20,
  },
  nearbyMeta: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  nearbyMetaText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E63946',
    borderRadius: 10,
    paddingVertical: 12,
  },
  acceptBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    color: '#fff',
  },
  taskTaken: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#10B98122',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  taskTakenText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: '#10B981',
  },
  notRegisted: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  notRegisteredTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: '#F0F4FF',
  },
  notRegisteredSub: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
    textAlign: 'center',
    lineHeight: 22,
  },
  registerBtn: {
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
