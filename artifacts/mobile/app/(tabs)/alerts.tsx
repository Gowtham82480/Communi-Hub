import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable,
  RefreshControl, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { useApp, EmergencyStatus } from '@/context/AppContext';
import { EmergencyCard } from '@/components/EmergencyCard';
import { StatusBadge } from '@/components/StatusBadge';

const FILTERS: { label: string; value: EmergencyStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Active', value: 'in_progress' },
  { label: 'Resolved', value: 'completed' },
];

export default function AlertsScreen() {
  const insets = useSafeAreaInsets();
  const { myEmergencies, refreshEmergencies } = useApp();
  const [filter, setFilter] = useState<EmergencyStatus | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  const filtered = filter === 'all' ? myEmergencies : myEmergencies.filter(e => e.status === filter);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshEmergencies();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <Text style={styles.headerTitle}>My Reports</Text>
        <Text style={styles.headerSub}>{myEmergencies.length} emergency report{myEmergencies.length !== 1 ? 's' : ''} submitted by you</Text>

        <View style={styles.filters}>
          {FILTERS.map(f => (
            <Pressable key={f.value} style={[styles.filterBtn, filter === f.value && styles.filterBtnActive]} onPress={() => setFilter(f.value)}>
              <Text style={[styles.filterText, filter === f.value && styles.filterTextActive]}>{f.label}</Text>
              {f.value !== 'all' && (
                <View style={[styles.filterCount, { backgroundColor: (Colors.status as any)[f.value] || Colors.status.pending }]}>
                  <Text style={styles.filterCountText}>{myEmergencies.filter(e => e.status === f.value).length}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 + bottomPad }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E63946" />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {myEmergencies.length === 0 ? (
              <>
                <MaterialCommunityIcons name="bell-plus-outline" size={56} color="#3B82F6" />
                <Text style={styles.emptyTitle}>No reports yet</Text>
                <Text style={styles.emptySubtext}>Use the SOS button or "Report" on the home screen to submit an emergency alert</Text>
                <Pressable style={styles.reportBtn} onPress={() => router.push('/emergency/report')}>
                  <MaterialCommunityIcons name="alert-circle" size={18} color="#fff" />
                  <Text style={styles.reportBtnText}>Report Emergency</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Feather name="filter" size={40} color="#8B9BB4" />
                <Text style={styles.emptyTitle}>No {filter.replace('_', ' ')} reports</Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.reportItem}>
            <EmergencyCard
              emergency={item}
              onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(item.id) } })}
            />
            <View style={styles.myBadge}>
              <Feather name="user" size={11} color="#3B82F6" />
              <Text style={styles.myBadgeText}>Your report</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0E1A' },
  header: {
    paddingHorizontal: 20, paddingBottom: 16,
    backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#1F2A3A',
  },
  headerTitle: { fontSize: 26, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  headerSub: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#8B9BB4', marginTop: 2, marginBottom: 14 },
  filters: { flexDirection: 'row', gap: 8 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1F2A3A' },
  filterBtnActive: { backgroundColor: '#E6394622', borderWidth: 1, borderColor: '#E6394644' },
  filterText: { fontSize: 13, fontFamily: 'Inter_500Medium', color: '#8B9BB4' },
  filterTextActive: { color: '#E63946' },
  filterCount: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  filterCountText: { fontSize: 10, fontFamily: 'Inter_700Bold', color: '#fff' },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: '#F0F4FF', marginTop: 4 },
  emptySubtext: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4', textAlign: 'center', lineHeight: 21, paddingHorizontal: 16 },
  reportBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E63946', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14, marginTop: 8 },
  reportBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: '#fff' },
  reportItem: { marginBottom: 4 },
  myBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#3B82F622', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: -4, marginLeft: 4, marginBottom: 8, borderWidth: 1, borderColor: '#3B82F633' },
  myBadgeText: { fontSize: 11, fontFamily: 'Inter_500Medium', color: '#3B82F6' },
});
