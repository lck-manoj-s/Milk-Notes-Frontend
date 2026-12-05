import { useState } from 'react';
import { useFieldUpdater } from '../../shared/hooks.js';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { LockIcon } from '../../shared/Icons.jsx';
import { passwordError } from '../../shared/validation.js';
import { Alert, AppLayout, Badge, Button, Card, PasswordField, PasswordRules } from '../../shared/ui.jsx';

export function SettingsScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const update = useFieldUpdater(setForm);

  function validate() {
    return passwordError(form.newPassword, form.confirmPassword);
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
