import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { homePathFor, useAuth } from '../../shared/auth-context.js';
import { ArrowRightIcon, ShieldIcon } from '../../shared/Icons.jsx';
import { AuthShell } from './AuthScreens.jsx';
import { Alert, Button, Field, PasswordField, PasswordRules } from '../../shared/ui.jsx';
import { loginNameError, milkmanCodeError, passwordError, tokenError } from '../../shared/validation.js';

export function ResetScreen() {
  const { rememberedCode, authenticate } = useAuth();
  const navigate = useNavigate();

  const [milkmanCode, setMilkmanCode] = useState(rememberedCode ?? '');
  const [loginName, setLoginName] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function validate() {
    const fieldProblem = milkmanCodeError(milkmanCode, false) || loginNameError(loginName)
      || tokenError(resetCode, 'Reset code');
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
      const result = await api.resetPassword({
        milkmanCode: milkmanCode.trim(),
        loginName: loginName.trim(),
        resetCode: resetCode.trim(),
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

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password"
      subtitle="Enter the one-time reset code issued by your admin or milkman."
      footer={
        <button type="button" className="link-button" onClick={() => navigate('/login')}>
          Back to sign in
        </button>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && <Alert title="Reset could not be completed">{error}</Alert>}
        <div className="form-row">
          <Field
            id="reset-code-milkman"
            label="Milkman code"
            value={milkmanCode}
            onChange={(event) => setMilkmanCode(event.target.value)}
            placeholder="e.g. DAIRY1"
            maxLength={15}
            hint="Admins: leave this blank."
          />
          <Field
            id="reset-login"
            label="Login name"
            value={loginName}
            onChange={(event) => setLoginName(event.target.value)}
            placeholder="Your login name"
            maxLength={15}
          />
        </div>
        <Field
          id="reset-token"
          label="Reset code"
          value={resetCode}
          onChange={(event) => setResetCode(event.target.value)}
          placeholder="XXXX-XXXX"
          maxLength={15}
          hint="Up to 15 characters. Dashes and lowercase letters are fine."
          className="field--code"
        />
        <PasswordField
          id="reset-password"
          label="New password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="Choose a strong password"
          autoComplete="new-password"
        />
        <PasswordRules value={newPassword} />
        <PasswordField
          id="reset-confirm"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat your password"
          autoComplete="new-password"
        />
        <Button type="submit" loading={busy} icon={ArrowRightIcon} className="btn--full">
          {busy ? 'Resetting…' : 'Reset password and sign in'}
        </Button>
        <p className="secure-note"><ShieldIcon size={14} />Your password is stored as a secure hash.</p>
      </form>
    </AuthShell>
  );
}
