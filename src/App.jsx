import { useState } from 'react';
import { AdminScreen } from './components/AdminScreen.jsx';
import { HomeScreen } from './components/HomeScreen.jsx';
import { LoginScreen, SetupScreen } from './components/AuthScreens.jsx';
import './App.css';

const SESSION_KEY = 'milknotes.session';
const CODE_KEY = 'milknotes.milkmanCode';

function readSession() {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [authView, setAuthView] = useState('login');
  const [rememberedCode, setRememberedCode] = useState(() => localStorage.getItem(CODE_KEY) ?? '');

  function handleAuthenticated(result, { milkmanCode, remember }) {
    const nextSession = {
      token: result.token,
      role: result.role,
      displayName: result.displayName,
    };
    setSession(nextSession);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));

    if (remember) {
      localStorage.setItem(CODE_KEY, milkmanCode);
      setRememberedCode(milkmanCode);
    } else {
      localStorage.removeItem(CODE_KEY);
      setRememberedCode('');
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setAuthView('login');
  }

  if (session?.role === 'ADMIN') {
    return <AdminScreen session={session} onLogout={handleLogout} />;
  }

  if (session) {
    return <HomeScreen session={session} onLogout={handleLogout} />;
  }

  if (authView === 'setup') {
    return (
      <SetupScreen
        rememberedCode={rememberedCode}
        onAuthenticated={handleAuthenticated}
        onBackToLogin={() => setAuthView('login')}
      />
    );
  }

  return (
    <LoginScreen
      rememberedCode={rememberedCode}
      onAuthenticated={handleAuthenticated}
      onGoSetup={() => setAuthView('setup')}
    />
  );
}
