import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring,
} from 'react-native-reanimated';

interface Props {
  onRecordingComplete: (uri: string) => void;
  onRecordingClear?: () => void;
  compact?: boolean;
}

export function VoiceRecorder({ onRecordingComplete, onRecordingClear, compact }: Props) {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecording, setHasRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [permError, setPermError] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recScale = useSharedValue(1);
  const recStyle = useAnimatedStyle(() => ({ transform: [{ scale: recScale.value }] }));

  const isWeb = Platform.OS === 'web';

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const startRecording = async () => {
    if (isWeb) {
      setPermError('Voice recording requires the Expo Go mobile app');
      return;
    }
    setPermError('');
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        setPermError('Microphone permission is required to record');
        return;
      }
      await audioRecorder.record();
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
      recScale.value = withRepeat(withTiming(1.2, { duration: 500, easing: Easing.inOut(Easing.ease) }), -1, true);
    } catch (e: any) {
      setPermError('Could not start recording. Please try again.');
      console.error('Recording error:', e);
    }
  };

  const stopRecording = async () => {
    try {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      recScale.value = withSpring(1);
      await audioRecorder.stop();
      setIsRecording(false);
      const uri = audioRecorder.uri;
      if (uri) {
        setHasRecording(true);
        setRecordedUri(uri);
        onRecordingComplete(uri);
      }
    } catch (e) {
      console.error('Stop recording error:', e);
      setIsRecording(false);
    }
  };

  const clearRecording = () => {
    setHasRecording(false);
    setRecordedUri(null);
    setSeconds(0);
    onRecordingClear?.();
  };

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <Animated.View style={recStyle}>
        <Pressable
          style={[
            styles.btn,
            isRecording && styles.btnRecording,
            hasRecording && !isRecording && styles.btnDone,
          ]}
          onPress={isRecording ? stopRecording : startRecording}
        >
          <Feather
            name={isRecording ? 'square' : hasRecording ? 'check' : 'mic'}
            size={compact ? 18 : 22}
            color="#fff"
          />
        </Pressable>
      </Animated.View>

      <View style={{ flex: 1 }}>
        <Text style={styles.label}>
          {isRecording
            ? `Recording... ${fmt(seconds)}`
            : hasRecording
              ? `Voice note recorded (${fmt(seconds)})`
              : isWeb
                ? 'Voice recording (mobile only)'
                : 'Tap mic to record voice note'}
        </Text>
        {permError ? <Text style={styles.errorText}>{permError}</Text> : null}
        {hasRecording && !isRecording && (
          <Text style={styles.hintText}>Tap mic to re-record</Text>
        )}
      </View>

      {hasRecording && !isRecording && (
        <Pressable onPress={clearRecording} style={styles.clearBtn}>
          <Feather name="x" size={14} color="#8B9BB4" />
        </Pressable>
      )}

      {hasRecording && !isRecording && (
        <Feather name="check-circle" size={16} color="#10B981" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1F2A3A',
  },
  containerCompact: { padding: 10 },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1F2A3A',
    borderWidth: 1,
    borderColor: '#2D3748',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRecording: {
    backgroundColor: '#E63946',
    borderColor: '#E6394888',
    shadowColor: '#E63946',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  btnDone: {
    backgroundColor: '#10B98133',
    borderColor: '#10B981',
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: '#8B9BB4',
  },
  hintText: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: '#4A5568',
    marginTop: 2,
  },
  errorText: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: '#E63946',
    marginTop: 2,
  },
  clearBtn: { padding: 4 },
});
