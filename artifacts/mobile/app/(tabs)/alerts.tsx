import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable,
  RefreshControl, useColorScheme, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { useApp, EmergencyStatus } from '@/context/AppContext';
import { EmergencyCard } from '@/components/EmergencyCard';

const FILTERS: { label: string; value: EmergencyStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Active', value: 'in_progress' },
  { label: 'Resolved', value: 'completed' },
];

export default function AlertsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { emergencies, refreshEmergencies } = useApp();
  const [filter, setFilter] = useState<EmergencyStatus | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  const filtered = filter === 'all' ? emergencies : emergencies.filter(e => e.status === filter);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshEmergencies();
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? Colors.dark.background : '#0A0E1A' }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <Text style={styles.headerTitle}>Emergency Alerts</Text>
        <Text style={styles.headerSub}>{filtered.length} report{filtered.length !== 1 ? 's' : ''}</Text>

        {/* Filters */}
        <View style={styles.filters}>
          {FILTERS.map(f => (
            <Pressable
              key={f.value}
              style={[styles.filterBtn, filter === f.value && styles.filterBtnActive]}
              onPress={() => setFilter(f.value)}
            >
              <Text style={[styles.filterText, filter === f.value && styles.filterTextActive]}>
                {f.label}
              </Text>
              {f.value !== 'all' && (
                <View style={[styles.filterCount, { backgroundColor: (Colors.status as any)[f.value] || Colors.status.pending }]}>
                  <Text style={styles.filterCountText}>
                    {f.value === 'all' ? emergencies.length : emergencies.filter(e => e.status === f.value).length}
                  </Text>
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
            <Feather name="bell-off" size={48} color="#8B9BB4" />
            <Text style={styles.emptyText}>No alerts</Text>
            <Text style={styles.emptySubtext}>No {filter === 'all' ? '' : filter.replace('_', ' ')} emergencies found</Text>
          </View>
        }
        renderItem={({ item }) => (
          <EmergencyCard
            emergency={item}
            onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(item.id) } })}
          />
        )}
      />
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
    marginBottom: 14,
  },
  filters: { flexDirection: 'row', gap: 8 },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1F2A3A',
  },
  filterBtnActive: { backgroundColor: '#E6394622', borderWidth: 1, borderColor: '#E6394644' },
  filterText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: '#8B9BB4',
  },
  filterTextActive: { color: '#E63946' },
  filterCount: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    color: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyText: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    color: '#F0F4FF',
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#8B9BB4',
  },
});
