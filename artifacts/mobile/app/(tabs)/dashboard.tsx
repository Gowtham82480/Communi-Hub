import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  RefreshControl, Platform, ActivityIndicator,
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

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Filter = 'all' | 'pending' | 'in_progress';

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { currentVolunteerId, emergencies, volunteers, tasks, refreshEmergencies, refreshTasks, acceptTask, completeTask } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  const myActiveTasks = tasks.filter(t => t.status === 'active');
  const myCompletedTasks = tasks.filter(t => t.status === 'completed');
  const isMyTask = (eid: number) => tasks.find(t => t.emergencyId === eid && t.status === 'active');

  const activeEmergencies = emergencies
    .filter(e => e.status !== 'completed')
    .map(e => ({
      ...e,
      distanceKm: userLocation
        ? haversine(userLocation.lat, userLocation.lng, e.latitude, e.longitude)
        : null,
    }))
    .filter(e => filter === 'all' ? true : e.status === filter)
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

  useEffect(() => {
    if (Platform.OS !== 'web') getLocation();
  }, []);

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({});
      setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    } catch { }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshEmergencies(), refreshTasks()]);
    setRefreshing(false);
  };

  const handleAccept = async (emergencyId: number) => {
    if (!currentVolunteerId) return;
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
    } catch { } finally { setActionLoading(null); }
  };

  if (!currentVolunteerId) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Text style={styles.headerTitle}>Volunteer Dashboard</Text>
          <Text style={styles.headerSub}>View & respond to emergency reports</Text>
        </View>
        <View style={styles.notRegistered}>
          <MaterialCommunityIcons name="account-heart-outline" size={72} color="#3B82F6" />
          <Text style={styles.notRegisteredTitle}>Volunteer Access Required</Text>
          <Text style={styles.notRegisteredSub}>
            Register as a verified volunteer to see all emergency reports and receive SMS alerts when people need help.
          </Text>
          <Pressable style={styles.registerBtn} onPress={() => router.push('/volunteer/register')}>
            <MaterialCommunityIcons name="account-check" size={18} color="#fff" />
            <Text style={styles.registerBtnText}>Register as Volunteer</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 + bottomPad }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E63946" />}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Volunteer Dashboard</Text>
              <Text style={styles.headerSub}>Volunteer ID #{currentVolunteerId}</Text>
            </View>
            <Pressable style={styles.mapBtn} onPress={() => router.push('/map')}>
              <Feather name="map" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>

        <View style={styles.content}>
          {/* Stats row */}
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: '#E6394622' }]}>
              <Text style={[styles.statNum, { color: '#E63946' }]}>{emergencies.filter(e => e.status !== 'completed').length}</Text>
              <Text style={styles.statLabel}>Active Alerts</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: '#F59E0B22' }]}>
              <Text style={[styles.statNum, { color: '#F59E0B' }]}>{myActiveTasks.length}</Text>
              <Text style={styles.statLabel}>My Tasks</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: '#10B98122' }]}>
              <Text style={[styles.statNum, { color: '#10B981' }]}>{myCompletedTasks.length}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
          </View>

          {/* My active tasks */}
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
                      <Text style={styles.taskDesc} numberOfLines={2}>{task.emergency.description}</Text>
                      <View style={styles.taskMeta}>
                        <Feather name="user" size={12} color="#8B9BB4" />
                        <Text style={styles.taskMetaText}>{task.emergency.reporterName}</Text>
                        <Feather name="phone" size={12} color="#8B9BB4" />
                        <Text style={styles.taskMetaText}>{task.emergency.reporterPhone}</Text>
                      </View>
                    </>
                  )}
                  <Pressable style={styles.completeBtn} onPress={() => handleComplete(task.id)} disabled={actionLoading === task.id}>
                    {actionLoading === task.id ? <ActivityIndicator size="small" color="#fff" /> : (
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

          {/* All emergency reports section */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Emergency Reports</Text>
              <View style={styles.filterRow}>
                {(['all', 'pending', 'in_progress'] as Filter[]).map(f => (
                  <Pressable key={f} style={[styles.chip, filter === f && styles.chipActive]} onPress={() => setFilter(f)}>
                    <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>{f === 'all' ? 'All' : f === 'pending' ? 'New' : 'Active'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {activeEmergencies.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="map-marker-check" size={40} color={Colors.status.completed} />
                <Text style={styles.emptyText}>No emergency reports</Text>
              </View>
            ) : (
              activeEmergencies.map(emergency => {
                const myTask = isMyTask(emergency.id);
                return (
                  <View key={emergency.id} style={[styles.reportCard, myTask && styles.reportCardAccepted]}>
                    <Pressable onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(emergency.id) } })}>
                      <View style={styles.reportCardHeader}>
                        <EmergencyTypeBadge type={emergency.emergencyType} />
                        <View style={styles.reportCardRight}>
                          {emergency.distanceKm !== null && (
                            <View style={styles.distBadge}>
                              <Feather name="navigation" size={11} color="#10B981" />
                              <Text style={styles.distText}>{emergency.distanceKm.toFixed(1)} km</Text>
                            </View>
                          )}
                          <StatusBadge status={emergency.status} size="sm" />
                        </View>
                      </View>
                      <Text style={styles.reportDesc} numberOfLines={2}>{emergency.description}</Text>
                      <View style={styles.reportMeta}>
                        <Feather name="user" size={11} color="#8B9BB4" />
                        <Text style={styles.reportMetaText}>{emergency.reporterName}</Text>
                        <Feather name="phone" size={11} color="#8B9BB4" />
                        <Text style={styles.reportMetaText}>{emergency.reporterPhone}</Text>
                        {emergency.aiVerified && (
                          <View style={styles.verifiedBadge}>
                            <MaterialCommunityIcons name="shield-check" size={11} color="#10B981" />
                            <Text style={styles.verifiedText}>Verified</Text>
                          </View>
                        )}
                      </View>
                    </Pressable>

                    {!myTask ? (
                      <Pressable style={styles.acceptBtn} onPress={() => handleAccept(emergency.id)} disabled={actionLoading === emergency.id}>
                        {actionLoading === emergency.id ? <ActivityIndicator size="small" color="#fff" /> : (
                          <>
                            <Feather name="check" size={15} color="#fff" />
                            <Text style={styles.acceptBtnText}>Accept Task</Text>
                          </>
                        )}
                      </Pressable>
                    ) : (
                      <View style={styles.acceptedRow}>
                        <Feather name="check-circle" size={14} color="#10B981" />
                        <Text style={styles.acceptedText}>You are responding</Text>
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
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  header: { paddingHorizontal: 20, paddingBottom: 16, backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 24, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  headerSub: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#8B9BB4', marginTop: 2 },
  mapBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#1F2A3A', alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statBox: { flex: 1, borderRadius: 14, padding: 14 },
  statNum: { fontSize: 26, fontFamily: 'Inter_700Bold' },
  statLabel: { fontSize: 11, fontFamily: 'Inter_400Regular', color: '#8B9BB4', marginTop: 2 },
  section: { marginBottom: 20 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  filterRow: { flexDirection: 'row', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: '#1F2A3A' },
  chipActive: { backgroundColor: '#E6394622', borderWidth: 1, borderColor: '#E6394444' },
  chipText: { fontSize: 12, fontFamily: 'Inter_500Medium', color: '#8B9BB4' },
  chipTextActive: { color: '#E63946' },
  taskCard: { backgroundColor: '#111827', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#F59E0B44', gap: 8, marginBottom: 10 },
  taskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  taskDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#F0F4FF', lineHeight: 20 },
  taskMeta: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  taskMetaText: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  completeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#10B981', borderRadius: 10, paddingVertical: 11 },
  completeBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#fff' },
  emptyBox: { alignItems: 'center', paddingVertical: 32, gap: 10, backgroundColor: '#111827', borderRadius: 14 },
  emptyText: { fontSize: 15, fontFamily: 'Inter_500Medium', color: '#8B9BB4' },
  reportCard: { backgroundColor: '#111827', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#1F2A3A', gap: 10, marginBottom: 10 },
  reportCardAccepted: { borderColor: '#10B98155' },
  reportCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reportCardRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  distBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#10B98122', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  distText: { fontSize: 11, fontFamily: 'Inter_600SemiBold', color: '#10B981' },
  reportDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#F0F4FF', lineHeight: 20 },
  reportMeta: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  reportMetaText: { fontSize: 11, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#10B98122', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  verifiedText: { fontSize: 10, fontFamily: 'Inter_600SemiBold', color: '#10B981' },
  acceptBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#E63946', borderRadius: 10, paddingVertical: 11 },
  acceptBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#fff' },
  acceptedRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#10B98122', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' },
  acceptedText: { fontSize: 12, fontFamily: 'Inter_500Medium', color: '#10B981' },
  notRegistered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  notRegisteredTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  notRegisteredSub: { fontSize: 15, fontFamily: 'Inter_400Regular', color: '#8B9BB4', textAlign: 'center', lineHeight: 22 },
  registerBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#3B82F6', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14, marginTop: 4 },
  registerBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: '#fff' },
});
