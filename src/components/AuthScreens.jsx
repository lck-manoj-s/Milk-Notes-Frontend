import { useEffect, useState } from 'react';
import { api } from '../api.js';

function Field({ label, hint, ...inputProps }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...inputProps} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function ErrorBox({ error }) {
  return error ? <div className="alert" role="alert">{error}</div> : null;
}

function BackendBadge() {
  const [state, setState] = useState('checking');
  useEffect(() => {
    api.health()
      .then((result) => setState(result.status === 'UP' ? 'online' : 'down'))
      .catch(() => setState('down'));
  }, []);
  const label = { checking: 'Checking backend…', online: 'Backend online', down: 'Backend unreachable' }[state];
  return <span className={`badge badge-${state}`}>{label}</span>;
}

export function LoginScreen({ rememberedCode, onAuthenticated, onGoSetup }) {
  const [milkmanCode, setMilkmanCode] = useState(rememberedCode ?? '');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(Boolean(rememberedCode));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await api.login({
        milkmanCode: milkmanCode.trim(),
        loginName: loginName.trim(),
        password,
      });
      onAuthenticated(result, { milkmanCode: milkmanCode.trim(), remember });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-brand">
        <div className="logo-mark">🥛</div>
        <h1>Milk Notes</h1>
        <p>Daily milk deliveries, collections and balances — in one place.</p>
        <BackendBadge />
      </div>

      <form className="card auth-card" onSubmit={handleSubmit}>
        <h2>Log in</h2>
        <p className="muted">Enter your milkman code and your account credentials.</p>

        <Field
          label="Milkman code"
          value={milkmanCode}
          onChange={(event) => setMilkmanCode(event.target.value)}
          placeholder="e.g. DAIRY1"
          hint="Admins: leave this blank."
          autoComplete="username"
        />
        <Field
          label="Login name"
          value={loginName}
          onChange={(event) => setLoginName(event.target.value)}
          placeholder="e.g. ramesh"
          autoComplete="username"
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Your password"
          autoComplete="current-password"
        />

        <label className="checkbox">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          Remember this code on this device
        </label>

        <ErrorBox error={error} />
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>

        <p className="auth-footer">
          First time here?{' '}
          <button className="link-button" type="button" onClick={onGoSetup}>
            Set up your account
          </button>
        </p>
      </form>
    </div>
  );
}

export function SetupScreen({ rememberedCode, onAuthenticated, onBackToLogin }) {
  const [milkmanCode, setMilkmanCode] = useState(rememberedCode ?? '');
  const [loginName, setLoginName] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.setup({
        milkmanCode: milkmanCode.trim(),
        loginName: loginName.trim(),
        setupCode: setupCode.trim(),
        newPassword,
      });
      onAuthenticated(result, { milkmanCode: milkmanCode.trim(), remember: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-brand">
        <div className="logo-mark">🥛</div>
        <h1>Milk Notes</h1>
        <p>One-time setup activates your account and logs you straight in.</p>
        <BackendBadge />
      </div>

      <form className="card auth-card" onSubmit={handleSubmit}>
        <h2>First-time setup</h2>
        <p className="muted">Use the setup code your admin gave you. Dashes and lowercase are fine.</p>

        <Field
          label="Milkman code"
          value={milkmanCode}
          onChange={(event) => setMilkmanCode(event.target.value)}
          placeholder="e.g. DAIRY1"
        />
        <Field
          label="Login name"
          value={loginName}
          onChange={(event) => setLoginName(event.target.value)}
          placeholder="e.g. ramesh"
        />
        <Field
          label="Setup code"
          value={setupCode}
          onChange={(event) => setSetupCode(event.target.value)}
          placeholder="XXXX-XXXX"
        />
        <Field
          label="New password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
        <Field
          label="Confirm password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat your password"
          autoComplete="new-password"
        />

        <ErrorBox error={error} />
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Setting up…' : 'Set up and log in'}
        </button>

        <p className="auth-footer">
          Already set up?{' '}
          <button className="link-button" type="button" onClick={onBackToLogin}>
            Back to login
          </button>
        </p>
      </form>
    </div>
  );
}
