import { useCallback, useMemo, useState } from 'react';
import { AuthContext, CODE_KEY, SESSION_KEY, readSession } from './auth-context.js';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [rememberedCode, setRememberedCode] = useState(() => localStorage.getItem(CODE_KEY) ?? '');

  const authenticate = useCallback((result, { milkmanCode = '', remember = false } = {}) => {
    const next = { token: result.token, role: result.role, displayName: result.displayName };
    setSession(next);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));

    if (remember) {
      localStorage.setItem(CODE_KEY, milkmanCode);
      setRememberedCode(milkmanCode);
    } else {
      localStorage.removeItem(CODE_KEY);
      setRememberedCode('');
    }
    return next;
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, rememberedCode, authenticate, logout }),
    [session, rememberedCode, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
