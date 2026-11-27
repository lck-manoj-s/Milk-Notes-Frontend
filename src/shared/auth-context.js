import { createContext, useContext } from 'react';

export const SESSION_KEY = 'milknotes.session';
export const CODE_KEY = 'milknotes.milkmanCode';

export const AuthContext = createContext(null);

export function readSession() {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function homePathFor(role) {
  return role === 'ADMIN' ? '/admin/milkmen/new' : '/app';
}

export function safeDestination(role, from) {
  if (!from) return homePathFor(role);
  if (role === 'ADMIN' && from.startsWith('/app')) return homePathFor(role);
  if (role !== 'ADMIN' && from.startsWith('/admin')) return homePathFor(role);
  return from;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider');
  return context;
}
