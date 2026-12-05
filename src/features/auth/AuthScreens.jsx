import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { homePathFor, safeDestination, useAuth } from '../../shared/auth-context.js';
import { ArrowRightIcon, CheckIcon, ShieldIcon } from '../../shared/Icons.jsx';
import { Alert, Brand, Button, Field, PasswordField, PasswordRules } from '../../shared/ui.jsx';
import { loginNameError, milkmanCodeError, passwordError, serverFieldErrors, tokenError } from '../../shared/validation.js';

function BackendBadge() {
  const [state, setState] = useState('checking');
  useEffect(() => {
    api.health()
      .then((result) => setState(result.status === 'UP' ? 'online' : 'down'))
      .catch(() => setState('down'));
  }, []);
  const label = {
    checking: 'Checking service…',
    online: 'All systems operational',
    down: 'Service unavailable',
  }[state];
  return (
    <span className={`status-dot status-dot--${state}`}>
      <span />
      {label}
    </span>
  );
}

export function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Brand />
        <div className="auth-aside-body">
          <div className="auth-eyebrow">{eyebrow}</div>
          <h1>Every litre,<br />accounted for.</h1>
          <p>
            A calm, dependable place for your daily milk deliveries, collections,
            balances and payments.
          </p>
          <ul className="auth-features">
            <li><CheckIcon size={15} />Quick daily entries</li>
            <li><CheckIcon size={15} />Clear balances and statements</li>
            <li><CheckIcon size={15} />Roles for every member</li>
          </ul>
        </div>
        <div className="auth-aside-footer">
          <BackendBadge />
          <span>© 2026 Milk Notes</span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-form-wrap">
          <div className="mobile-brand"><Brand /></div>
          <div className="auth-form-head">
            <h2>{title}</h2>
            <p className="muted">{subtitle}</p>
          </div>
          {children}
          {footer && <div className="auth-form-footer">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function LoginScreen() {
  const { rememberedCode, authenticate } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [milkmanCode, setMilkmanCode] = useState(rememberedCode ?? '');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(Boolean(rememberedCode));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const code = milkmanCode.trim();
    const login = loginName.trim();
    const problem = milkmanCodeError(code, false) || loginNameError(login) || (!password ? 'Enter your password.' : null);
    if (problem) { setError(problem); return; }
    setError(null);
    setBusy(true);
    try {
      const result = await api.login({
        milkmanCode: code,
        loginName: login,
        password,
      });
      authenticate(result, { milkmanCode: code, remember });
      navigate(safeDestination(result.role, location.state?.from), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      subtitle="Use your milkman code and account credentials to continue."
      footer={
        <div className="auth-footer-stack">
          <div>
            <span>New to Milk Notes?</span>{' '}
            <button type="button" className="link-button" onClick={() => navigate('/setup')}>
              Set up your account
            </button>
          </div>
          <div>
            <button type="button" className="link-button" onClick={() => navigate('/reset')}>
              Forgot your password?
            </button>
          </div>
        </div>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && <Alert title="Unable to sign in">{error}</Alert>}
        <Field
          id="login-code"
          label="Milkman code"
          value={milkmanCode}
          onChange={(event) => setMilkmanCode(event.target.value)}
          placeholder="e.g. DAIRY1"
          maxLength={15}
          hint="Required for milkmen, producers and consumers. Admins leave this blank."
          autoComplete="organization"
        />
        <Field
          id="login-name"
          label="Login name"
          value={loginName}
          onChange={(event) => setLoginName(event.target.value)}
          placeholder="Your login name"
          maxLength={15}
          autoComplete="username"
        />
        <PasswordField
          id="login-password"
          label="Password"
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
        <Button type="submit" loading={busy} icon={ArrowRightIcon} className="btn--full">
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}

export function SetupScreen() {
  const { rememberedCode, authenticate } = useAuth();
  const navigate = useNavigate();

  const [milkmanCode, setMilkmanCode] = useState(rememberedCode ?? '');
  const [loginName, setLoginName] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function validate() {
    const fieldProblem = milkmanCodeError(milkmanCode) || loginNameError(loginName)
      || tokenError(setupCode, 'Setup code');
    if (fieldProblem) return fieldProblem;
    return passwordError(newPassword, confirmPassword);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await api.setup({
        milkmanCode: milkmanCode.trim(),
        loginName: loginName.trim(),
        setupCode: setupCode.trim(),
        newPassword,
      });
      authenticate(result, { milkmanCode: milkmanCode.trim(), remember: true });
      navigate(homePathFor(result.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const issues = serverFieldErrors(error);

  return (
    <AuthShell
      eyebrow="One-time setup"
      title="Activate your account"
      subtitle="Enter the setup code from your admin and choose a password. You'll be signed in automatically."
      footer={
        <>
          <span>Already have a password?</span>
          <button type="button" className="link-button" onClick={() => navigate('/login')}>
            Back to sign in
          </button>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && !error.data?.errors?.length && <Alert title="Setup could not be completed">{error}</Alert>}
        <div className="form-row">
          <Field
            id="setup-code-milkman"
            label="Milkman code"
            value={milkmanCode}
            onChange={(event) => setMilkmanCode(event.target.value)}
            placeholder="e.g. DAIRY1"
            maxLength={15}
          />
          <Field
            id="setup-login"
            label="Login name"
            value={loginName}
            onChange={(event) => setLoginName(event.target.value)}
            placeholder="Your login name"
            maxLength={15}
          />
        </div>
        <Field
          id="setup-token"
          label="Setup code"
          value={setupCode}
          onChange={(event) => setSetupCode(event.target.value)}
          placeholder="XXXX-XXXX"
          maxLength={15}
          hint="Up to 15 characters. Dashes and lowercase letters are fine."
          error={issues.setupCode}
          className="field--code"
        />
        <PasswordField
          id="setup-password"
          label="New password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="Choose a strong password"
          autoComplete="new-password"
          error={issues.newPassword}
        />
        <PasswordRules value={newPassword} />
        <PasswordField
          id="setup-confirm"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat your password"
          autoComplete="new-password"
        />
        <Button type="submit" loading={busy} icon={ArrowRightIcon} className="btn--full">
          {busy ? 'Setting up…' : 'Set up and sign in'}
        </Button>
        <p className="secure-note"><ShieldIcon size={14} />Your password is stored as a secure hash.</p>
      </form>
    </AuthShell>
  );
}
