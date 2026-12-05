import { useEffect, useState } from 'react';
import { ACTIVE_FILTERS } from '../../shared/constants.js';
import { useFieldUpdater } from '../../shared/hooks.js';
import { Link, NavLink, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { Pagination } from '../../shared/Pagination.jsx';
import { formatDateTime } from '../../shared/format.js';
import { loginNameError, milkmanCodeError, nameError } from '../../shared/validation.js';
import { KeyIcon, LockIcon, PlusIcon, RefreshIcon } from '../../shared/Icons.jsx';
import { Alert, AppLayout, Badge, Button, Card, CopyButton, Field, Modal } from '../../shared/ui.jsx';

function emptyForm() {
  return { code: '', name: '', phone: '', loginName: '', displayName: '' };
}

function SetupCodeResult({ result, showRegenerateLink = false }) {
  if (!result) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon"><KeyIcon size={24} /></span>
        <h4>No code to show yet</h4>
        <p className="muted">The one-time setup code will appear here after you create or regenerate one.</p>
      </div>
    );
  }

  return (
    <div className="code-result">
      <span className="code-result-label">One-time setup code</span>
      <div className="code-value">{result.setupCode}</div>
      <CopyButton value={result.setupCode} label="Copy code" />
      <div className="code-meta">
        <div><span>Milkman</span><strong>{result.code}</strong></div>
        <div><span>Login name</span><strong>{result.loginName}</strong></div>
        <div><span>Valid until</span><strong>{formatDateTime(result.setupCodeExpiresAt)}</strong></div>
        <div><span>Milkman ID</span><strong>{result.milkmanId}</strong></div>
      </div>
      <Alert tone="info" title="Hand this code to the milkman">
        It is shown only once. They use it on the sign-in screen to set a password.
      </Alert>
      {showRegenerateLink && (
        <Link className="text-link" to={`/admin/setup-code/${result.milkmanId}`}>
          Regenerate this code later <span aria-hidden="true">→</span>
        </Link>
      )}
    </div>
  );
}

export function AdminLayout() {
  const { session, logout } = useAuth();

  const sidebar = (
    <nav className="sidebar-nav" aria-label="Administration">
      <span className="sidebar-label">Manage</span>
      <NavLink to="/admin/milkmen/new" className={({ isActive }) => (isActive ? 'active' : '')}>
        <PlusIcon size={17} />Milkmen
      </NavLink>
      <NavLink to="/admin/setup-code" className={({ isActive }) => (isActive ? 'active' : '')}>
        <RefreshIcon size={17} />Regenerate code
      </NavLink>
      <NavLink to="/admin/password-reset" className={({ isActive }) => (isActive ? 'active' : '')}>
        <LockIcon size={17} />Reset password
      </NavLink>
    </nav>
  );

  return (
    <AppLayout session={session} onLogout={logout} section="Administration" sidebar={sidebar}
     >
      <Outlet />
    </AppLayout>
  );
}

export function CreateMilkmanPanel() {
  const { session } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [milkmen, setMilkmen] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [page, setPage] = useState(0);
  const [activeFilter, setActiveFilter] = useState('ACTIVE');
  const [result, setResult] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [displayNameAuto, setDisplayNameAuto] = useState(true);
  const [busy, setBusy] = useState(false);

  async function loadMilkmen() {
    const data = await api.listMilkmen({ page, size: 15, activeFilter }, session.token);
    setPageData(data);
    setMilkmen(data?.content ?? []);
  }

  useEffect(() => {
    let active = true;
    api.listMilkmen({ page, size: 15, activeFilter }, session.token)
      .then((data) => {
        if (active) {
          setPageData(data);
          setMilkmen(data?.content ?? []);
        }
      })
      .catch(() => { if (active) { setPageData(null); setMilkmen([]); } });
    return () => { active = false; };
  }, [session.token, page, activeFilter, toast]);

  const update = useFieldUpdater(setForm);

  async function setMilkmanActive(milkman) {
    try {
      await api.setMilkmanActive(milkman.id, !milkman.active, session.token);
      await loadMilkmen();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function setMilkmanFeatureKey(milkmanId, featureKey) {
    try {
      const updated = await api.setMilkmanFeatureKey(milkmanId, featureKey, session.token);
      setMilkmen((previous) => previous?.map((milkman) => (milkman.id === updated.id ? updated : milkman)));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const code = form.code.trim();
    const name = form.name.trim();
    const loginName = form.loginName.trim();
    const displayName = (displayNameAuto ? form.name : form.displayName).trim();
    if (!code || !name || !loginName || !displayName) {
      toast('Code, business name, login name and display name are required.', 'error');
      return;
    }
    const problem = milkmanCodeError(code) || nameError(name, 'Business name')
      || loginNameError(loginName) || nameError(displayName, 'Display name');
    if (problem) { toast(problem, 'error'); return; }
    setResult(null);
    setBusy(true);
    try {
      setResult(await api.createMilkman(
        { ...form, code, name, loginName, displayName }, session.token));
      setCreateOpen(false);
      setForm(emptyForm());
      setPage(0);
      const updated = await api.listMilkmen({ page: 0, size: 15, activeFilter }, session.token);
      setPageData(updated);
      setMilkmen(updated?.content ?? []);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <p className="eyebrow">Administration / Milkmen</p>
          <h1>Milkmen</h1>
          <p className="page-subtitle">Registered businesses and their sign-in accounts.</p>
        </div>
        <Button icon={PlusIcon} onClick={() => { setForm(emptyForm()); setDisplayNameAuto(true); setCreateOpen(true); }}>
          Create milkman
        </Button>
      </div>

      <div className="preset-row">
        {ACTIVE_FILTERS.map((filter) => (
          <button key={filter} type="button" className={activeFilter === filter ? 'active' : ''}
            onClick={() => { setActiveFilter(filter); setPage(0); }}>
            {filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      <Card title="All milkmen" description="Manage status, setup codes and password resets from the row actions.">
        {milkmen === null ? (
          <p className="muted">Loading milkmen…</p>
        ) : milkmen.length === 0 ? (
          <div className="empty-state">
            <h4>No milkmen yet</h4>
            <p className="muted">Use “Create milkman” to register the first business.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Login</th>
                  <th>Status</th>
                  <th>Feature key</th>
                  <th>Action Buttons</th>
                </tr>
              </thead>
              <tbody>
                {milkmen.map((milkman) => (
                  <tr key={milkman.id}>
                    <td><strong>{milkman.code}</strong></td>
                    <td>{milkman.name}</td>
                    <td className="muted">{milkman.phone ?? '—'}</td>
                    <td className="muted">{milkman.loginName ?? '—'}</td>
                    <td><Badge tone={milkman.active ? 'success' : 'neutral'}>{milkman.active ? 'Active' : 'Inactive'}</Badge></td>
                    <td>
                      <input type="checkbox" checked={milkman.featureKey}
                        onChange={(event) => setMilkmanFeatureKey(milkman.id, event.target.checked)}
                        aria-label={`Feature key for ${milkman.code}`} />
                    </td>
                    <td>
                      <div className="button-row">
                        <Button size="table" variant={milkman.active ? 'secondary' : 'primary'}
                          title={milkman.active ? 'Click to make inactive' : 'Click to make active'}
                          onClick={() => setMilkmanActive(milkman)}>
                          {milkman.active ? 'Make Inactive' : 'Make active'}
                        </Button>
                        {milkman.active && !milkman.passwordSet && (
                          <Button size="table" variant="secondary"
                            onClick={() => navigate(`/admin/setup-code/${milkman.id}`)}>
                            Regenerate
                          </Button>
                        )}
                        {milkman.active && milkman.passwordSet && (
                          <Button size="table" variant="secondary"
                            onClick={() => navigate(`/admin/password-reset?milkmanId=${milkman.id}`)}>
                            Reset password
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination
        page={pageData?.page ?? page} totalPages={pageData?.totalPages ?? 0}
        totalElements={pageData?.totalElements ?? 0} size={pageData?.size ?? 15}
        onChange={setPage}
      />

      <Modal open={createOpen} title="Create milkman"
        description="Register a business and issue a one-time setup code for its owner."
        onClose={() => setCreateOpen(false)}>
        <form className="stack" onSubmit={handleSubmit}>
          <div className="form-row">
            <Field id="create-code" label="Milkman code" value={form.code} onChange={update('code')} placeholder="e.g. DAIRY1"
              maxLength={15} hint="Up to 15 characters: uppercase letters, digits, space, _ or -. Must start with a letter." />
            <Field id="create-phone" label={<span>Phone <span className="opt">Optional</span></span>}
              value={form.phone} onChange={update('phone')} placeholder="e.g. 9876543210" />
          </div>
          <Field id="create-name" label="Business name" value={form.name} onChange={update('name')} placeholder="e.g. Ramesh Dairy"
            maxLength={100} hint="Letters, digits and spaces; must start with a letter." />
          <div className="form-divider"><span>First user</span></div>
          <div className="form-row">
            <Field id="create-login" label="Login name" value={form.loginName} onChange={update('loginName')} placeholder="e.g. ramesh"
              maxLength={15} hint="Up to 15 lowercase letters or digits; must start with a letter." />
            {!displayNameAuto && (
              <Field id="create-display" label="Display name" value={form.displayName} onChange={update('displayName')} placeholder="e.g. Ramesh"
                maxLength={100} hint="Letters, digits and spaces; must start with a letter." />
            )}
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={displayNameAuto}
              onChange={(event) => {
                const auto = event.target.checked;
                setDisplayNameAuto(auto);
                if (auto) setForm((p) => ({ ...p, displayName: p.name }));
              }} />
            <span>Use the business name as the display name</span>
          </label>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy} icon={PlusIcon}>Create milkman</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(result)} title="Milkman created"
        description="Share this one-time setup code securely with the milkman."
        onClose={() => setResult(null)}>
        {result && <SetupCodeResult result={result} />}
        <div className="dialog-footer">
          <Button onClick={() => setResult(null)}>Done</Button>
        </div>
      </Modal>
    </>
  );
}

export function RegenerateRoute() {
  const { milkmanId } = useParams();
  return <RegeneratePanel key={milkmanId ?? 'new'} routeId={milkmanId} />;
}

export function RegeneratePanel({ routeId }) {
  const { session } = useAuth();
  const toast = useToast();
  const [milkmanId, setMilkmanId] = useState(routeId ?? '');
  const [milkmen, setMilkmen] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api.listMilkmen({ page: 0, size: 100, activeFilter: 'ACTIVE' }, session.token)
      .then((data) => { if (active) setMilkmen(data?.content ?? []); })
      .catch(() => { if (active) setMilkmen([]); });
    return () => { active = false; };
  }, [session.token, toast]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!milkmanId.trim()) {
      toast('Enter the milkman ID shown on the setup code.', 'error');
      return;
    }
        setResult(null);
    setBusy(true);
    try {
      setResult(await api.regenerateSetupCode(milkmanId.trim(), session.token));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <p className="eyebrow">Administration / Regenerate code</p>
          <h1>Regenerate setup code</h1>
          <p className="page-subtitle">Issue a fresh code when the original was lost or has expired.</p>
        </div>
        <Badge tone="neutral">48 hour validity</Badge>
      </div>
      <div className="split-grid">
        <Card title="Find the account" description="Enter the numeric milkman ID. The previous code stops working immediately.">
          <form className="stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Milkman</span>
              <div className="input-wrap">
                <select value={milkmanId} onChange={(event) => setMilkmanId(event.target.value)}>
                  <option value="">Select milkman</option>
                  {(milkmen ?? []).filter((milkman) => !milkman.passwordSet).map((milkman) => (
                    <option key={milkman.id} value={milkman.id}>
                      {milkman.name} ({milkman.code}) · #{milkman.id}
                    </option>
                  ))}
                </select>
              </div>
              <span className="field-hint">Only accounts that are active and have not set a password can be regenerated.</span>
            </label>
            <div className="form-actions">
              <Button type="submit" loading={busy} icon={RefreshIcon}>Regenerate code</Button>
              <Button type="button" variant="secondary" disabled={busy}
                onClick={() => { setMilkmanId(''); setResult(null); }}>Cancel</Button>
            </div>
            <Alert tone="info">
              If the milkman has already set a password, ask them to use the sign-in screen instead.
            </Alert>
          </form>
        </Card>
        <Card title="New setup code">
          <SetupCodeResult result={result} />
        </Card>
      </div>
    </>
  );
}

export function AdminPasswordResetPanel() {
  const { session } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [targetType, setTargetType] = useState('milkman');
  const [targetId, setTargetId] = useState(params.get('milkmanId') ?? '');
  const [milkmen, setMilkmen] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [note, setNote] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listMilkmen({ page: 0, size: 1000, activeFilter: 'ACTIVE' }, session.token),
      api.listAdmins(session.token),
    ]).then(([milkmanData, adminData]) => {
      if (active) {
        setMilkmen(milkmanData?.content ?? []);
        setAdmins(adminData ?? []);
      }
    }).catch(() => { if (active) { setMilkmen([]); setAdmins([]); } });
    return () => { active = false; };
  }, [session.token, toast]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!targetId.trim()) {
      toast(`Enter the ${targetType} ID.`, 'error');
      return;
    }
        setResult(null);
    setBusy(true);
    try {
      setResult(targetType === 'admin'
        ? await api.requestAdminPasswordReset(targetId.trim(), note.trim(), session.token)
        : await api.requestPasswordReset(targetId.trim(), note.trim(), session.token));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <p className="eyebrow">Administration / Reset password</p>
          <h1>Reset a password</h1>
          <p className="page-subtitle">Issue a one-time code for a milkman or another admin who forgot their password.</p>
        </div>
        <Badge tone="neutral">48 hour validity</Badge>
      </div>
      <div className="split-grid">
        <Card title="Find the account" description="Works even after setup is complete.">
          <form className="stack" onSubmit={handleSubmit}>
            <div className="preset-row">
              <button type="button" className={targetType === 'milkman' ? 'active' : ''}
                onClick={() => { setTargetType('milkman'); setTargetId(''); setResult(null); }}>Milkman</button>
              <button type="button" className={targetType === 'admin' ? 'active' : ''}
                onClick={() => { setTargetType('admin'); setTargetId(''); setResult(null); }}>Admin</button>
            </div>
            <label className="field">
              <span>{targetType === 'admin' ? 'Admin' : 'Milkman'}</span>
              <div className="input-wrap">
                <select value={targetId} onChange={(event) => setTargetId(event.target.value)}>
                  <option value="">Select {targetType}</option>
                  {(targetType === 'admin' ? admins : milkmen)
                    .filter((account) => account.passwordSet)
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {targetType === 'admin'
                          ? account.loginName
                          : `${account.name} (${account.code}) · #${account.id}`}
                      </option>
                    ))}
                </select>
              </div>
              <span className="field-hint">Only accounts that have set a password can be reset.</span>
            </label>
            <Field
              id="admin-reset-note"
              label="Handoff note (optional)"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Sent by phone on 18 Nov"
              maxLength={300}
              hint="Recorded for audit only; the code is never sent automatically."
            />
            <div className="form-actions">
              <Button type="submit" loading={busy} icon={LockIcon}>Issue reset code</Button>
              <Button type="button" variant="secondary" disabled={busy}
                onClick={() => { setTargetId(''); setNote(''); setResult(null); }}>Cancel</Button>
            </div>
          </form>
        </Card>
        <Card title="Reset code">
          {!result ? (
            <div className="empty-state">
              <span className="empty-state-icon"><LockIcon size={24} /></span>
              <h4>No code to show yet</h4>
              <p className="muted">The one-time reset code will appear here once only.</p>
            </div>
          ) : (
            <div className="code-result">
              <span className="code-result-label">One-time reset code</span>
              <div className="code-value">{result.resetCode}</div>
              <CopyButton value={result.resetCode} label="Copy code" />
              <div className="code-meta">
                <div><span>Login name</span><strong>{result.loginName}</strong></div>
                <div><span>Valid until</span><strong>{formatDateTime(result.expiresAt)}</strong></div>
                <div><span>User ID</span><strong>{result.userId}</strong></div>
              </div>
              <Alert tone="info" title="Share this securely">
                Shown only once. The user enters it on the sign-in screen under “Forgot your password?”.
              </Alert>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
