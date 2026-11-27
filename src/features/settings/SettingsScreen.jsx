import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { LockIcon } from '../../shared/Icons.jsx';
import { Alert, AppLayout, Badge, Button, Card, PasswordField, PasswordRules } from '../../shared/ui.jsx';

export function SettingsScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function validate() {
    if (!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,72}$/.test(form.newPassword)) {
      return 'Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a special character.';
    }
    if (form.newPassword !== form.confirmPassword) return 'The two passwords do not match.';
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      toast(problem, 'error');
      return;
    }
        setDone(false);
    setBusy(true);
    try {
      await api.changePassword({
        oldPassword: form.oldPassword,
        newPassword: form.newPassword,
      }, session.token);
      setDone(true);
      setForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppLayout session={session} onLogout={logout} section="Settings">
      <div className="page-header">
        <div>
          <p className="eyebrow">Account / Security</p>
          <h1>Change password</h1>
          <p className="page-subtitle">Confirm your current password, then choose a strong new one.</p>
        </div>
        <Badge tone="accent">{session.role}</Badge>
      </div>
      <Card title="Password" description="Existing sessions stay active for up to 12 hours.">
        <form className="stack" onSubmit={handleSubmit} style={{ maxWidth: 480 }}>
          {done && <Alert tone="success" title="Password updated">Use your new password next time you sign in.</Alert>}
          <PasswordField
            id="current-password"
            label="Current password"
            value={form.oldPassword}
            onChange={update('oldPassword')}
            placeholder="Your current password"
            autoComplete="current-password"
          />
          <PasswordField
            id="new-password"
            label="New password"
            value={form.newPassword}
            onChange={update('newPassword')}
            placeholder="Choose a strong password"
            autoComplete="new-password"
          />
          <PasswordRules value={form.newPassword} />
          <PasswordField
            id="confirm-password"
            label="Confirm new password"
            value={form.confirmPassword}
            onChange={update('confirmPassword')}
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
          <div className="form-actions">
            <Button type="submit" loading={busy} icon={LockIcon}>Update password</Button>
            <Button type="button" variant="secondary" disabled={busy}
              onClick={() => {
                setForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
                setDone(false);
                navigate('/app');
              }}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </AppLayout>
  );
}
