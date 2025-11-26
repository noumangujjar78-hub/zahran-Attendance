import { AttendanceRecord, AppSettings, User } from '../types';
import { MOCK_USERS } from '../constants';

const STORAGE_KEY_ATTENDANCE = 'geoattend_logs_v1';
const STORAGE_KEY_SETTINGS = 'geoattend_settings_v1';
const STORAGE_KEY_OFFLINE_QUEUE = 'geoattend_offline_queue_v1';
// Bumped version to v2 to reset admin credentials for users
const STORAGE_KEY_USERS = 'geoattend_users_v2'; 

// --- User Management ---

export const getUsers = (): User[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY_USERS);
    if (data) return JSON.parse(data);
    
    // Seed with Mock/Default users if empty
    const defaults = MOCK_USERS;
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(defaults));
    return defaults;
  } catch {
    return [];
  }
};

export const saveUser = (user: User): boolean => {
  const users = getUsers();
  if (users.find(u => u.email === user.email)) {
    return false; // Email exists
  }
  const updated = [...users, user];
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(updated));
  return true;
};

export const updateUser = (updatedUser: User): void => {
  const users = getUsers();
  const index = users.findIndex(u => u.id === updatedUser.id);
  if (index !== -1) {
    users[index] = updatedUser;
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  }
};

export const authenticateUser = (email: string, pass: string): User | null => {
  const users = getUsers();
  return users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === pass) || null;
};

// --- Main Attendance Storage ---

export const getStoredAttendance = (): AttendanceRecord[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY_ATTENDANCE);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to load attendance', error);
    return [];
  }
};

export const saveAttendance = (record: AttendanceRecord): AttendanceRecord[] => {
  const current = getStoredAttendance();
  const updated = [record, ...current];
  localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(updated));
  return updated;
};

// --- Offline Queue Management ---

export const getOfflineQueue = (): AttendanceRecord[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY_OFFLINE_QUEUE);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const saveOfflineRecord = (record: AttendanceRecord) => {
  const current = getOfflineQueue();
  // Ensure we don't duplicate by ID if retrying
  if (!current.find(r => r.id === record.id)) {
    const updated = [record, ...current];
    localStorage.setItem(STORAGE_KEY_OFFLINE_QUEUE, JSON.stringify(updated));
  }
};

export const clearOfflineQueue = () => {
  localStorage.removeItem(STORAGE_KEY_OFFLINE_QUEUE);
};

// --- Settings Management ---

export const getAppSettings = (): AppSettings => {
  try {
    const data = localStorage.getItem(STORAGE_KEY_SETTINGS);
    return data ? JSON.parse(data) : { lateThreshold: '09:00' };
  } catch {
    return { lateThreshold: '09:00' };
  }
};

export const saveAppSettings = (settings: AppSettings) => {
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
};

export const clearAllData = () => {
    localStorage.removeItem(STORAGE_KEY_ATTENDANCE);
    localStorage.removeItem(STORAGE_KEY_SETTINGS);
    localStorage.removeItem(STORAGE_KEY_OFFLINE_QUEUE);
    // We usually don't clear users on a data wipe unless hard reset
};