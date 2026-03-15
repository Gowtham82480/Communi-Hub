import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api` : '/api';

export type EmergencyType = 'flood' | 'fire' | 'medical' | 'rescue';
export type EmergencyStatus = 'pending' | 'in_progress' | 'completed';
export type VolunteerSkill = 'doctor' | 'driver' | 'engineer' | 'first_aid' | 'rescue_worker';
export type VerificationStatus = 'pending' | 'verified' | 'suspicious';

export interface Emergency {
  id: number;
  reporterName: string;
  reporterPhone: string;
  latitude: number;
  longitude: number;
  emergencyType: EmergencyType;
  description: string;
  status: EmergencyStatus;
  imageUrl?: string | null;
  voiceNoteUrl?: string | null;
  aiVerified: boolean;
  aiLabel?: string | null;
  createdAt: string;
  updatedAt: string;
  distanceKm?: number;
}

export interface Volunteer {
  id: number;
  name: string;
  phone: string;
  email: string;
  skills: VolunteerSkill[];
  latitude?: number | null;
  longitude?: number | null;
  verificationStatus: VerificationStatus;
  isAvailable: boolean;
  proofDocumentUrl?: string | null;
  createdAt: string;
  distanceKm?: number;
}

export interface Task {
  id: number;
  emergencyId: number;
  volunteerId: number;
  status: 'active' | 'completed' | 'cancelled';
  acceptedAt: string;
  completedAt?: string | null;
  emergency?: Emergency;
}

interface AppContextValue {
  currentVolunteerId: number | null;
  setCurrentVolunteerId: (id: number | null) => void;
  emergencies: Emergency[];
  myEmergencies: Emergency[];
  volunteers: Volunteer[];
  tasks: Task[];
  isLoading: boolean;
  refreshEmergencies: () => Promise<void>;
  refreshVolunteers: () => Promise<void>;
  refreshTasks: () => Promise<void>;
  createEmergency: (data: Omit<Emergency, 'id' | 'status' | 'aiVerified' | 'createdAt' | 'updatedAt'>) => Promise<Emergency>;
  createVolunteer: (data: Omit<Volunteer, 'id' | 'verificationStatus' | 'isAvailable' | 'createdAt'>) => Promise<Volunteer>;
  acceptTask: (emergencyId: number, volunteerId: number) => Promise<void>;
  completeTask: (taskId: number) => Promise<void>;
  updateVolunteerLocation: (volunteerId: number, lat: number, lng: number) => Promise<void>;
  baseUrl: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentVolunteerId, setCurrentVolunteerIdState] = useState<number | null>(null);
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [myEmergencyIds, setMyEmergencyIds] = useState<number[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const myEmergencies = emergencies.filter(e => myEmergencyIds.includes(e.id));

  useEffect(() => {
    AsyncStorage.getItem('volunteerId').then(id => {
      if (id) setCurrentVolunteerIdState(parseInt(id));
    });
    AsyncStorage.getItem('my_emergency_ids').then(ids => {
      if (ids) setMyEmergencyIds(JSON.parse(ids));
    });
    refreshEmergencies();
    refreshVolunteers();
  }, []);

  useEffect(() => {
    if (currentVolunteerId) {
      refreshTasks();
    }
  }, [currentVolunteerId]);

  const setCurrentVolunteerId = async (id: number | null) => {
    setCurrentVolunteerIdState(id);
    if (id) {
      await AsyncStorage.setItem('volunteerId', String(id));
    } else {
      await AsyncStorage.removeItem('volunteerId');
    }
  };

  const refreshEmergencies = async () => {
    try {
      const res = await fetch(`${BASE_URL}/emergencies`);
      if (res.ok) {
        const data = await res.json();
        setEmergencies(data);
      }
    } catch (e) {
      console.error('Failed to fetch emergencies:', e);
    }
  };

  const refreshVolunteers = async () => {
    try {
      const res = await fetch(`${BASE_URL}/volunteers`);
      if (res.ok) {
        const data: Volunteer[] = await res.json();
        setVolunteers(data);
        const phones = data.filter(v => v.verificationStatus === 'verified' && v.phone).map(v => v.phone);
        await AsyncStorage.setItem('volunteer_phones', JSON.stringify(phones));
      }
    } catch (e) {
      console.error('Failed to fetch volunteers:', e);
    }
  };

  const refreshTasks = async () => {
    if (!currentVolunteerId) return;
    try {
      const res = await fetch(`${BASE_URL}/tasks?volunteerId=${currentVolunteerId}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(data);
      }
    } catch (e) {
      console.error('Failed to fetch tasks:', e);
    }
  };

  const createEmergency = async (data: any): Promise<Emergency> => {
    const res = await fetch(`${BASE_URL}/emergencies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create emergency');
    const emergency = await res.json();
    setEmergencies(prev => [emergency, ...prev]);
    const newIds = [...myEmergencyIds, emergency.id];
    setMyEmergencyIds(newIds);
    await AsyncStorage.setItem('my_emergency_ids', JSON.stringify(newIds));
    return emergency;
  };

  const createVolunteer = async (data: any): Promise<Volunteer> => {
    const res = await fetch(`${BASE_URL}/volunteers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to register volunteer');
    const volunteer = await res.json();
    setVolunteers(prev => [...prev, volunteer]);
    return volunteer;
  };

  const acceptTask = async (emergencyId: number, volunteerId: number): Promise<void> => {
    const res = await fetch(`${BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emergencyId, volunteerId }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to accept task');
    }
    await refreshTasks();
    await refreshEmergencies();
  };

  const completeTask = async (taskId: number): Promise<void> => {
    const res = await fetch(`${BASE_URL}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    if (!res.ok) throw new Error('Failed to complete task');
    await refreshTasks();
    await refreshEmergencies();
  };

  const updateVolunteerLocation = async (volunteerId: number, lat: number, lng: number): Promise<void> => {
    await fetch(`${BASE_URL}/volunteers/${volunteerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: lat, longitude: lng }),
    });
  };

  return (
    <AppContext.Provider value={{
      currentVolunteerId,
      setCurrentVolunteerId,
      emergencies,
      myEmergencies,
      volunteers,
      tasks,
      isLoading,
      refreshEmergencies,
      refreshVolunteers,
      refreshTasks,
      createEmergency,
      createVolunteer,
      acceptTask,
      completeTask,
      updateVolunteerLocation,
      baseUrl: BASE_URL,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
