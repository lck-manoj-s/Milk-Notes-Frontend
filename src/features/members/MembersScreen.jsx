import { useCallback, useEffect, useState } from 'react';
import { ACTIVE_FILTERS, FILTER_LABELS, MEMBER_LABELS, PAGE_SIZE } from '../../shared/constants.js';
import { useFieldUpdater } from '../../shared/hooks.js';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatMoney } from '../../shared/format.js';
import { InfoIcon, PlusIcon, UsersIcon } from '../../shared/Icons.jsx';
import { MembersImportPanel } from './MembersImportPanel.jsx';
import { Pagination } from '../../shared/Pagination.jsx';
import { loginNameError, nameError } from '../../shared/validation.js';
import {
  AppLayout, Badge, Button, Card, CopyButton, Drawer, Field, FormSection, Modal, PageHeader, SkeletonRows,
} from '../../shared/ui.jsx';

const TYPES = {
  producers: { label: MEMBER_LABELS.producers, subtitle: 'People and businesses that supply milk to you.' },
  consumers: { label: MEMBER_LABELS.consumers, subtitle: 'People and businesses that buy milk from you.' },
};

const emptyForm = () => ({ name: '', phone: '', isMilkman: false, active: true, wantsAccount: false, loginName: '', displayName: '' });

export function MembersRoute() {
  const { type } = useParams();
  return <MembersScreen key={type ?? 'producers'} />;
}

export function MembersScreen() {
  const { type } = useParams();
  const { session, logout } = useAuth();
  const toast = useToast();
  const [importType, setImportType] = useState(null);
  const config = TYPES[type];

  const [members, setMembers] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [tabCounts, setTabCounts] = useState({ producers: 0, consumers: 0 });
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('ACTIVE');
  const [form, setForm] = useState(emptyForm);
  const [displayNameAuto, setDisplayNameAuto] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  const [resetResult, setResetResult] = useState(null);

  function load() {
    return api.listMembers(type, { page, size: PAGE_SIZE, search, activeFilter }, session.token)
      .then((data) => { setPageData(data); setMembers(data?.content ?? []); })
      .catch((err) => { setPageData(null); setMembers([]); toast(err.message, 'error'); });
  }

  function handleBackFromImport() {
    setImportType(null);
    load();
    loadTabCounts();
  }

  const loadTabCounts = useCallback(() => {
    let active = true;
    Promise.all([
      api.listAllMembers('producers', session.token),
      api.listAllMembers('consumers', session.token),
    ]).then(([producers, consumers]) => {
      if (active) setTabCounts({ producers: producers?.totalElements ?? 0, consumers: consumers?.totalElements ?? 0 });
    }).catch(() => {});
    return () => { active = false; };
  }, [session.token]);

  useEffect(() => loadTabCounts(), [loadTabCounts]);

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    api.listMembers(type, { page, size: PAGE_SIZE, search, activeFilter }, session.token)
      .then((data) => {
        if (active) { setPageData(data); setMembers(data?.content ?? []); }
      })
      .catch((err) => { if (active) { setPageData(null); setMembers([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [type, session.token, config, page, search, activeFilter, toast]);

  const update = useFieldUpdater(setForm);

  if (!config) return <Navigate to="/app/members/producers" replace />;


  function openAdd() {
    setEditing(null);
    setForm(emptyForm());
    setCreated(null);
    setDisplayNameAuto(true);
    setDrawerOpen(true);
  }

  function openEdit(member) {
    setEditing(member.id);
    setForm({
      name: member.name, phone: member.phone ?? '', isMilkman: member.isMilkman,
      active: member.active,
      wantsAccount: false, loginName: '', displayName: '',
    });
    setDrawerOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const nameProblem = nameError(name, 'Name');
    if (nameProblem) { toast(nameProblem, 'error'); return; }
    const displayName = (displayNameAuto ? name : form.displayName).trim();
    if (!editing && form.wantsAccount) {
      if (!form.loginName.trim() || !displayName) {
        toast('Login name and display name are required for a new account.', 'error');
        return;
      }
      const accountProblem = loginNameError(form.loginName.trim()) || nameError(displayName, 'Display name');
      if (accountProblem) { toast(accountProblem, 'error'); return; }
    }
    setBusy(true);
    try {
      if (editing) {
        await api.updateMember(type, editing, {
          name: form.name.trim(), phone: form.phone.trim() || null, isMilkman: form.isMilkman,
          active: form.active,
        }, session.token);
        setEditing(null);
        setDrawerOpen(false);
      } else {
        const payload = { name: form.name.trim(), phone: form.phone.trim() || null, isMilkman: form.isMilkman };
        if (form.wantsAccount) {
          payload.loginName = form.loginName.trim();
          payload.displayName = displayName.trim();
        }
        setCreated(await api.createMember(type, payload, session.token));
        setDrawerOpen(false);
      }
      setForm(emptyForm());
      await load();
      loadTabCounts();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleMemberActive(member) {
    try {
      await api.updateMember(type, member.id, {
        name: member.name,
        phone: member.phone ?? null,
        isMilkman: member.isMilkman,
        active: !member.active,
      }, session.token);
      await load();
      loadTabCounts();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function handleRegenerateSetupCode(member) {
    setCreated(null);
    setResetResult(null);
    try {
      setResetResult(await api.regenerateMemberSetupCode(type, member.id, session.token));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <PageHeader
        eyebrow={`Members / ${config.label}`}
        title={config.label}
        subtitle={config.subtitle}
        action={
          <div className="button-row">
            <Button icon={PlusIcon} onClick={openAdd}>Add {type === 'producers' ? 'producer' : 'consumer'}</Button>
            {importType ? (
              <Button variant="secondary" icon={UsersIcon} onClick={handleBackFromImport}>
                Back to {type}
              </Button>
            ) : (
              <Button variant="secondary" icon={UsersIcon} onClick={() => setImportType(type)}>
                Import {type === 'producers' ? 'producer' : 'consumer'}
              </Button>
            )}
          </div>
        }
      />

      {importType ? (
        <MembersImportPanel type={importType} onClose={handleBackFromImport} />
      ) : (
      <>
      <div className="tabs" role="tablist">
        <NavLink to="/app/members/producers" className={({ isActive }) => (isActive ? 'active' : '')}>
          Producers <span className="tab-count">{tabCounts.producers}</span>
        </NavLink>
        <NavLink to="/app/members/consumers" className={({ isActive }) => (isActive ? 'active' : '')}>
          Consumers <span className="tab-count">{tabCounts.consumers}</span>
        </NavLink>
      </div>


      <Card title={`${config.label} list`} description="Search, review balances and manage member accounts.">
        <div className="list-toolbar">
          <div className="search-wrap">
            <input value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(0);
                setSearch(event.target.value);
              }}
              placeholder="Search by name or phone" aria-label="Search members" />
          </div>

          <div className="preset-row">
            {ACTIVE_FILTERS.map((filter) => (
              <button key={filter} type="button" className={activeFilter === filter ? 'active' : ''}
                onClick={() => { setActiveFilter(filter); setPage(0); }}>
                {FILTER_LABELS[filter]}
              </button>
            ))}
          </div>
        </div>
        {members === null ? (
          <SkeletonRows rows={5} />
        ) : members.length === 0 ? (
          <div className="empty-state"><h4>No members found</h4><p className="muted">Add one using the button above.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th><th>Phone</th>
                  <th>
                    Type{' '}
                    <span title="Milkman = another milkman; Regular = a normal producer/consumer.">
                      <InfoIcon size={13} />
                    </span>
                  </th>
                  <th>
                    Account{' '}
                    <span title="Linked = this member has a login account to use the application; None = offline member with no login.">
                      <InfoIcon size={13} />
                    </span>
                  </th>
                  <th>Active</th>
                  <th>{type === 'producers' ? 'Payable to producer' : 'Payable by consumer'}</th>
                  <th>Action Buttons</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id}>
                    <td><strong>{member.name}</strong></td>
                    <td className="muted">{member.phone ?? '—'}</td>
                    <td><Badge tone={member.isMilkman ? 'accent' : 'neutral'}>{member.isMilkman ? 'Milkman' : 'Regular'}</Badge></td>
                    <td><Badge tone={member.userId ? 'success' : 'neutral'}>{member.userId ? 'Linked' : 'Not linked'}</Badge></td>
                    <td><Badge tone={member.active ? 'success' : 'neutral'}>{member.active ? 'Active' : 'Inactive'}</Badge></td>
                    <td>{formatMoney(member.balance)}</td>
                    <td>
                      <div className="button-row">
                        <Button size="table" onClick={() => openEdit(member)}>Edit</Button>
                        <Button size="table" variant={member.active ? 'secondary' : 'primary'}
                          title={member.active ? 'Click to make inactive' : 'Click to make active'}
                          onClick={() => toggleMemberActive(member)}>
                          {member.active ? 'Make Inactive' : 'Make Active'}
                        </Button>
                        {member.userId && !member.passwordSet && (
                          <Button size="table" variant="secondary" onClick={() => handleRegenerateSetupCode(member)}>
                            Reset setup code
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
      </>
      )}

      <Modal
        open={Boolean(created || resetResult)}
        title={created ? 'Member created' : 'Setup code issued'}
        description={created && !created.setupCode
          ? 'The member has been created.'
          : 'This code is shown only once. Share it securely with the member so they can set their password.'}
        onClose={() => { setCreated(null); setResetResult(null); }}
      >
        {created?.setupCode && (
          <div className="created-code">
            <p className="muted">Login name: <strong>{created.loginName}</strong></p>
            <div className="code-value code-value--small">{created.setupCode}</div>
            <CopyButton value={created.setupCode} label="Copy code" />
            <p className="muted">Valid until {new Date(created.setupCodeExpiresAt).toLocaleString()}</p>
          </div>
        )}
        {resetResult && (
          <div className="created-code">
            <p className="muted">Login name: <strong>{resetResult.loginName}</strong></p>
            <div className="code-value code-value--small">{resetResult.setupCode}</div>
            <CopyButton value={resetResult.setupCode} label="Copy code" />
            <p className="muted">Valid until {new Date(resetResult.expiresAt).toLocaleString()}</p>
          </div>
        )}
        <div className="dialog-footer">
          <Button onClick={() => { setCreated(null); setResetResult(null); }}>Done</Button>
        </div>
      </Modal>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit member' : `Add ${type === 'producers' ? 'producer' : 'consumer'}`}>
        <form className="stack" onSubmit={handleSubmit}>
          <FormSection title="Member details">
            <Field id="member-name" label="Name" value={form.name} onChange={update('name')} placeholder="e.g. Ramesh Dairy"
              maxLength={100} hint="Letters, digits and spaces; must start with a letter." />
            <Field id="member-phone" label={<span>Phone <span className="opt">Optional</span></span>}
              value={form.phone} onChange={update('phone')} placeholder="e.g. 9876543210" />
            <label className="checkbox">
              <input type="checkbox" checked={form.isMilkman}
                onChange={(event) => setForm((p) => ({ ...p, isMilkman: event.target.checked }))} />
              <span>This member is also a milkman. Milk supplied to or received from them uses the exchange rate.</span>
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={form.active}
                onChange={(event) => setForm((p) => ({ ...p, active: event.target.checked }))} />
              <span>This member is active.</span>
            </label>
          </FormSection>
          {!editing && (
            <FormSection title="Login account"
              hint="A login lets this member view their own statement and raise corrections. You can create one later using Reset setup code.">
              <label className="checkbox">
                <input type="checkbox" checked={form.wantsAccount}
                  onChange={(event) => setForm((p) => ({ ...p, wantsAccount: event.target.checked }))} />
                <span>Create a login account for this member now</span>
              </label>
              {form.wantsAccount && (
                <>
                  <label className="checkbox">
                    <input type="checkbox" checked={displayNameAuto}
                      onChange={(event) => {
                        const auto = event.target.checked;
                        setDisplayNameAuto(auto);
                        if (auto) setForm((p) => ({ ...p, displayName: p.name }));
                      }} />
                    <span>Use the member name as the display name</span>
                  </label>
                  <Field id="member-login" label="Login name" value={form.loginName} onChange={update('loginName')} placeholder="e.g. ramesh"
                    maxLength={15} hint="Up to 15 lowercase letters or digits; must start with a letter." />
                  {!displayNameAuto && (
                    <Field id="member-display" label="Display name" value={form.displayName} onChange={update('displayName')} placeholder="e.g. Ramesh"
                      maxLength={100} hint="Letters, digits and spaces; must start with a letter." />
                  )}
                </>
              )}
            </FormSection>
          )}
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Add member'}</Button>
          </div>
        </form>
      </Drawer>
    </AppLayout>
  );
}
