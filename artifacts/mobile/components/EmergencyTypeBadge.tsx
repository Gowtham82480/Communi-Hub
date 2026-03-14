import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '@/constants/colors';
import { EmergencyType } from '@/context/AppContext';

const EMERGENCY_CONFIG: Record<EmergencyType, { label: string; icon: string; color: string }> = {
  flood: { label: 'Flood', icon: 'water', color: Colors.emergency.flood },
  fire: { label: 'Fire', icon: 'fire', color: Colors.emergency.fire },
  medical: { label: 'Medical', icon: 'hospital-box', color: Colors.emergency.medical },
  rescue: { label: 'Rescue', icon: 'lifebuoy', color: Colors.emergency.rescue },
};

interface Props {
  type: EmergencyType;
  size?: 'sm' | 'md';
}

export function EmergencyTypeBadge({ type, size = 'md' }: Props) {
  const config = EMERGENCY_CONFIG[type];
  const isSmall = size === 'sm';

  return (
    <View style={[styles.badge, { backgroundColor: config.color + '22', borderColor: config.color + '44' }, isSmall && styles.badgeSm]}>
      <MaterialCommunityIcons name={config.icon as any} size={isSmall ? 12 : 14} color={config.color} />
      <Text style={[styles.label, { color: config.color }, isSmall && styles.labelSm]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  labelSm: {
    fontSize: 11,
  },
});
