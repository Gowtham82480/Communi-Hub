import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Colors from '@/constants/colors';
import { useApp, Emergency } from '@/context/AppContext';
import { EmergencyTypeBadge } from '@/components/EmergencyTypeBadge';
import { StatusBadge } from '@/components/StatusBadge';

const isWeb = Platform.OS === 'web';

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { emergencies, volunteers } = useApp();
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedEmergency, setSelectedEmergency] = useState<Emergency | null>(null);
  const [MapComponents, setMapComponents] = useState<{ MapView: any; Marker: any } | null>(null);

  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : 0;

  useEffect(() => {
    if (!isWeb) {
      loadMap();
      getLocation();
    }
  }, []);

  const loadMap = async () => {
    try {
      const maps = await import('react-native-maps');
      setMapComponents({ MapView: maps.default, Marker: maps.Marker });
    } catch (e) {
      console.log('Maps not available');
    }
  };

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      }
    } catch (e) {}
  };

  const emergencyColor = (type: string) => (Colors.emergency as any)[type] || '#E63946';

  const activeEmergencies = emergencies.filter(e => e.status !== 'completed');
  const verifiedVolunteers = volunteers.filter(v => v.verificationStatus === 'verified' && v.latitude && v.longitude);

  const initialRegion = userLocation
    ? { ...userLocation, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : { latitude: 0, longitude: 0, latitudeDelta: 50, longitudeDelta: 50 };

  const darkMapStyle = [
    { elementType: 'geometry', stylers: [{ color: '#1a1f2e' }] },
    { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8b9bb4' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#0a0e1a' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1f2a3a' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0d1520' }] },
  ];

  const renderListView = () => (
    <ScrollView contentContainerStyle={[styles.listContent, { paddingBottom: 100 + bottomPad }]}>
      {!isWeb && (
        <View style={styles.webMapNotice}>
          <MaterialCommunityIcons name="map-marker-radius" size={48} color="#3B82F6" />
          <Text style={styles.webMapTitle}>Loading Map...</Text>
          <Text style={styles.webMapSub}>Interactive map loading, see emergency list below</Text>
        </View>
      )}

      {isWeb && (
        <View style={styles.webMapNotice}>
          <MaterialCommunityIcons name="map-marker-radius" size={48} color="#3B82F6" />
          <Text style={styles.webMapTitle}>Live Crisis Map</Text>
          <Text style={styles.webMapSub}>Scan the QR code in the URL bar with Expo Go to view the interactive map on your device</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Active Emergencies ({activeEmergencies.length})</Text>
      {activeEmergencies.length === 0 && (
        <View style={styles.emptyCard}>
          <MaterialCommunityIcons name="map-check" size={32} color={Colors.status.completed} />
          <Text style={styles.emptyText}>No active emergencies</Text>
        </View>
      )}
      {activeEmergencies.map(e => (
        <Pressable
          key={e.id}
          style={styles.listCard}
          onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(e.id) } })}
        >
          <View style={styles.listCardHeader}>
            <EmergencyTypeBadge type={e.emergencyType} />
            <StatusBadge status={e.status} size="sm" />
          </View>
          <Text style={styles.listCardDesc} numberOfLines={2}>{e.description}</Text>
          <Text style={styles.listCardMeta}>{e.reporterName} • {e.latitude.toFixed(4)}, {e.longitude.toFixed(4)}</Text>
        </Pressable>
      ))}

      <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Verified Volunteers ({verifiedVolunteers.length})</Text>
      {verifiedVolunteers.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No verified volunteers with location set</Text>
        </View>
      )}
      {verifiedVolunteers.map(v => (
        <View key={v.id} style={styles.listCard}>
          <View style={styles.volunteerRow}>
            <View style={styles.volunteerAvatar}>
              <Text style={styles.volunteerAvatarText}>{v.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.volunteerName}>{v.name}</Text>
              <Text style={styles.listCardMeta}>{v.skills.join(' • ')}</Text>
            </View>
            <View style={styles.onlineDot} />
          </View>
        </View>
      ))}
    </ScrollView>
  );

  if (isWeb || !MapComponents) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: topPad + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Live Crisis Map</Text>
          <View style={{ width: 40 }} />
        </View>
        {renderListView()}
      </View>
    );
  }

  const { MapView, Marker } = MapComponents;

  return (
    <View style={styles.container}>
      <View style={[styles.mapHeader, { paddingTop: topPad + 16 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={20} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Live Crisis Map</Text>
        <View style={{ width: 40 }} />
      </View>

      <MapView
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation={!!userLocation}
        showsMyLocationButton={true}
        customMapStyle={darkMapStyle}
      >
        {activeEmergencies.map(e => (
          <Marker
            key={`emergency-${e.id}`}
            coordinate={{ latitude: e.latitude, longitude: e.longitude }}
            onPress={() => setSelectedEmergency(e)}
          >
            <View style={[styles.markerContainer, { backgroundColor: emergencyColor(e.emergencyType) }]}>
              <MaterialCommunityIcons name="alert" size={16} color="#fff" />
            </View>
          </Marker>
        ))}

        {verifiedVolunteers.map(v => (
          <Marker
            key={`volunteer-${v.id}`}
            coordinate={{ latitude: v.latitude!, longitude: v.longitude! }}
          >
            <View style={[styles.markerContainer, { backgroundColor: '#3B82F6' }]}>
              <MaterialCommunityIcons name="account" size={14} color="#fff" />
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#E63946' }]} />
          <Text style={styles.legendText}>Emergency</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#3B82F6' }]} />
          <Text style={styles.legendText}>Volunteer</Text>
        </View>
      </View>

      {/* Emergency Detail */}
      {selectedEmergency && (
        <View style={styles.emergencyDetail}>
          <View style={styles.detailHeader}>
            <EmergencyTypeBadge type={selectedEmergency.emergencyType} />
            <Pressable onPress={() => setSelectedEmergency(null)}>
              <Feather name="x" size={18} color="#8B9BB4" />
            </Pressable>
          </View>
          <Text style={styles.detailDesc} numberOfLines={2}>{selectedEmergency.description}</Text>
          <View style={styles.detailFooter}>
            <StatusBadge status={selectedEmergency.status} size="sm" />
            <Pressable
              style={styles.detailViewBtn}
              onPress={() => {
                setSelectedEmergency(null);
                router.push({ pathname: '/emergency/[id]', params: { id: String(selectedEmergency.id) } });
              }}
            >
              <Text style={styles.detailViewBtnText}>View Details</Text>
              <Feather name="arrow-right" size={14} color="#3B82F6" />
            </Pressable>
          </View>
        </View>
      )}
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
  mapHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: 'rgba(17,24,39,0.9)',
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
  map: { flex: 1 },
  markerContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  legend: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    flexDirection: 'row',
    gap: 14,
    backgroundColor: 'rgba(17,24,39,0.9)',
    padding: 10,
    borderRadius: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, fontFamily: 'Inter_500Medium', color: '#F0F4FF' },
  emergencyDetail: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    left: 100,
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 8,
  },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#F0F4FF', lineHeight: 20 },
  detailFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailViewBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailViewBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: '#3B82F6' },
  listContent: { padding: 16 },
  webMapNotice: {
    alignItems: 'center',
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 32,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 12,
  },
  webMapTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', color: '#F0F4FF' },
  webMapSub: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4', textAlign: 'center', lineHeight: 20 },
  sectionTitle: { fontSize: 17, fontFamily: 'Inter_700Bold', color: '#F0F4FF', marginBottom: 12 },
  emptyCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 24,
    marginBottom: 10,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  listCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2A3A',
    gap: 8,
  },
  listCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listCardDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', color: '#F0F4FF', lineHeight: 20 },
  listCardMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#8B9BB4' },
  volunteerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  volunteerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3B82F622',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3B82F644',
  },
  volunteerAvatarText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#3B82F6' },
  volunteerName: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: '#F0F4FF' },
  onlineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#10B981' },
});
