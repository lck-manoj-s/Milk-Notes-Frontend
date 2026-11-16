import { useState } from 'react';
import { api } from '../api.js';

function Field({ label, ...inputProps }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...inputProps} />
    </label>
  );
}

function formatExpiry(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

export function AdminScreen({ session, onLogout }) {
  const [form, setForm] = useState({
    code: '',
    name: '',
    phone: '',
    loginName: '',
    displayName: '',
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setCopied(false);
    setBusy(true);
    try {
      const created = await api.createMilkman(form, session.token);
      setResult(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!result?.setupCode) return;
    try {
      await navigator.clipboard.writeText(result.setupCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <strong>Milk Notes</strong>
          <span className="header-subtitle">Administration</span>
        </div>
        <div className="header-user">
          <span className="role-pill">{session.role}</span>
          <span>{session.displayName}</span>
          <button className="secondary" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main className="app-main">
        <div className="page-heading">
          <h2>Create a milkman</h2>
          <p className="muted">Registers a new business and issues a one-time setup code for its owner.</p>
        </div>

        <div className="two-column">
          <form className="card" onSubmit={handleSubmit}>
            <h3>Milkman details</h3>
            <Field
              label="Code"
              value={form.code}
              onChange={update('code')}
              placeholder="e.g. DAIRY1"
              hint="Unique, short identifier used at login."
            />
            <Field
              label="Business name"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. Ramesh Dairy"
            />
            <Field
              label="Phone (optional)"
              value={form.phone}
              onChange={update('phone')}
              placeholder="e.g. 9876543210"
            />
            <h3>First user</h3>
            <Field
              label="Login name"
              value={form.loginName}
              onChange={update('loginName')}
              placeholder="e.g. ramesh"
            />
            <Field
              label="Display name"
              value={form.displayName}
              onChange={update('displayName')}
              placeholder="e.g. Ramesh"
            />

            {error && <div className="alert" role="alert">{error}</div>}
            <button className="primary" type="submit" disabled={busy}>
              {busy ? 'Creating…' : 'Create milkman'}
            </button>
          </form>

          <section className="card">
            <h3>Setup code</h3>
            {!result ? (
              <p className="muted placeholder">
                After you create a milkman, the one-time setup code appears here.
                Hand it to the milkman — it is shown only once.
              </p>
            ) : (
              <div className="setup-result">
                <p className="muted">Give these details to <strong>{result.loginName}</strong>:</p>
                <div className="setup-code">{result.setupCode}</div>
                <button className="secondary" type="button" onClick={copyCode}>
                  {copied ? 'Copied!' : 'Copy code'}
                </button>
                <dl className="detail-list">
                  <div><dt>Milkman code</dt><dd>{result.code}</dd></div>
                  <div><dt>Login name</dt><dd>{result.loginName}</dd></div>
                  <div><dt>Valid until</dt><dd>{formatExpiry(result.setupCodeExpiresAt)}</dd></div>
                  <div><dt>Milkman ID</dt><dd>{result.milkmanId}</dd></div>
                </dl>
                <p className="hint-box">
                  On the login screen, choose <strong>Set up your account</strong> and enter this code
                  to choose a password and log in.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
