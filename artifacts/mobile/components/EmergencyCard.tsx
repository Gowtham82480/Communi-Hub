import React from 'react';
import { View, Text, StyleSheet, Pressable, useColorScheme } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import Colors from '@/constants/colors';
import { Emergency } from '@/context/AppContext';
import { EmergencyTypeBadge } from './EmergencyTypeBadge';
import { StatusBadge } from './StatusBadge';

interface Props {
  emergency: Emergency;
  onPress?: () => void;
  showDistance?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function EmergencyCard({ emergency, onPress, showDistance }: Props) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? Colors.dark : Colors.light;

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const timeAgo = (date: string) => {
    const diff = (Date.now() - new Date(date).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <AnimatedPressable
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, animStyle]}
      onPress={onPress}
      onPressIn={() => { scale.value = withSpring(0.97); }}
      onPressOut={() => { scale.value = withSpring(1); }}
    >
      <View style={styles.header}>
        <EmergencyTypeBadge type={emergency.emergencyType} />
        <StatusBadge status={emergency.status} size="sm" />
      </View>

      <Text style={[styles.description, { color: theme.text }]} numberOfLines={2}>
        {emergency.description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.metaRow}>
          <Feather name="user" size={12} color={theme.textSecondary} />
          <Text style={[styles.meta, { color: theme.textSecondary }]}>{emergency.reporterName}</Text>
        </View>
        <View style={styles.metaRow}>
          <Feather name="clock" size={12} color={theme.textSecondary} />
          <Text style={[styles.meta, { color: theme.textSecondary }]}>{timeAgo(emergency.createdAt)}</Text>
        </View>
        {showDistance && emergency.distanceKm !== undefined && (
          <View style={styles.metaRow}>
            <Feather name="map-pin" size={12} color={theme.textSecondary} />
            <Text style={[styles.meta, { color: theme.textSecondary }]}>{emergency.distanceKm.toFixed(1)} km</Text>
          </View>
        )}
      </View>

      {!emergency.aiVerified && (
        <View style={styles.suspiciousBanner}>
          <MaterialCommunityIcons name="alert-circle" size={12} color="#F59E0B" />
          <Text style={styles.suspiciousText}>Suspicious Report</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  description: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  meta: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  suspiciousBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  suspiciousText: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    color: '#F59E0B',
  },
});
