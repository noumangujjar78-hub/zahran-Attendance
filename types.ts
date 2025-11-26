import React from 'react';

export type Role = 'admin' | 'staff';
export type Lang = 'en' | 'ar';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Stored securely in real app, plain/hashed here for demo
  role: Role;
  jobTitle?: string;
  phone?: string;
  iqamaNumber?: string;
  avatar?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  timestamp: number; // Unix timestamp
  dateStr: string; // DD/MM/YYYY
  timeStr: string; // HH:MM
  latitude: number;
  longitude: number;
  status: 'present' | 'late' | 'absent';
  locationAccuracy: number;
  deviceId: string;
  note?: string; // Reason for lateness or general note
  synced?: boolean; // Offline sync status
}

export interface AppSettings {
  lateThreshold: string; // "HH:MM" format, e.g., "09:00"
}

export interface AppState {
  currentUser: User | null;
  language: Lang;
  attendanceLogs: AttendanceRecord[];
}

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
}