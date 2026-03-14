import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import Colors from '@/constants/colors';
import { VolunteerSkill } from '@/context/AppContext';

const SKILL_CONFIG: Record<VolunteerSkill, { label: string; icon: string; iconSet: 'mci' | 'feather'; color: string }> = {
  doctor: { label: 'Doctor', icon: 'stethoscope', iconSet: 'mci', color: Colors.skills.doctor },
  driver: { label: 'Driver', icon: 'car', iconSet: 'feather', color: Colors.skills.driver },
  engineer: { label: 'Engineer', icon: 'hard-hat', iconSet: 'mci', color: Colors.skills.engineer },
  first_aid: { label: 'First Aid', icon: 'medical-bag', iconSet: 'mci', color: Colors.skills.first_aid },
  rescue_worker: { label: 'Rescue', icon: 'lifebuoy', iconSet: 'mci', color: Colors.skills.rescue_worker },
};

interface Props {
  skill: VolunteerSkill;
  selected?: boolean;
  onPress?: () => void;
}

export function SkillBadge({ skill, selected, onPress }: Props) {
  const config = SKILL_CONFIG[skill];

  return (
    <View style={[styles.badge, { backgroundColor: config.color + (selected ? '33' : '11'), borderColor: config.color + (selected ? '88' : '33'), borderWidth: selected ? 1.5 : 1 }]}>
      {config.iconSet === 'mci' ? (
        <MaterialCommunityIcons name={config.icon as any} size={13} color={config.color} />
      ) : (
        <Feather name={config.icon as any} size={13} color={config.color} />
      )}
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});
