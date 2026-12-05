import { useCallback, useEffect, useState } from 'react';
import { MILK_TYPES, CORRECTION_STATUSES, PAGE_SIZE } from '../../shared/constants.js';
import { useFieldUpdater } from '../../shared/hooks.js';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatMoney, formatQuantity, todayIso } from '../../shared/format.js';
import { parseQuantity } from '../../shared/quantity.js';
import { Pagination } from '../../shared/Pagination.jsx';
import { AppLayout, Badge, Button, Card, Drawer, Field } from '../../shared/ui.jsx';

function StatusBadge({ status }) {
  const tone = status === 'ACCEPTED' ? 'success' : status === 'REJECTED' ? 'neutral' : 'accent';
  return <Badge tone={tone}>{status}</Badge>;
}

export function CorrectionComparison({ correction, onClose, onDecide, viewerRole }) {
  if (!correction) return null;
  const originalAmount = Number(correction.originalAmount ?? 0);
  const adjustment = Number(correction.proposedAdjustment ?? 0);
  const proposedAmount = originalAmount + adjustment;
  const rows = [
    ['Quantity', correction.originalQtyMl == null ? '—' : formatQuantity(correction.originalQtyMl),
      formatQuantity(correction.proposedQtyMl)],
    ['Milk type', correction.originalMilkType ?? '—', correction.proposedMilkType],
    ['Amount', formatMoney(originalAmount), formatMoney(proposedAmount)],
  ];

  return (
    <Drawer open onClose={onClose} title="Review proposed correction">
      <p className="muted">{correction.memberName} · {correction.reason}</p>
      <div className="comparison">
        <table className="data-table comparison-table">
          <thead><tr><th>Field</th><th>Original</th><th>Proposed</th></tr></thead>
          <tbody>
            {rows.map(([label, before, after]) => (
              <tr key={label}><td className="muted">{label}</td><td>{before}</td><td><strong>{after}</strong></td></tr>
            ))}
          </tbody>
        </table>
        <div className="comparison-adjustment">
          <span>Adjustment to balance</span>
          <strong className={adjustment < 0 ? 'credit' : 'debit'}>{formatMoney(adjustment)}</strong>
        </div>
      </div>
      <div className="button-row">
        <Button onClick={() => onDecide(correction.id, true)}>
          {viewerRole === 'MILKMAN' ? 'Approve & apply' : 'Accept & apply'}
        </Button>
        <Button variant="secondary" onClick={() => onDecide(correction.id, false)}>Reject</Button>
      </div>
    </Drawer>
  );
}

function CorrectionTable({ corrections, onReview, canDecide = () => true }) {
  if (!corrections || corrections.length === 0) {
    return (
      <div className="empty-state">
        <h4>No corrections</h4>
        <p className="muted">Proposed changes will appear here.</p>
      </div>
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr><th>Member</th><th>Raised by</th><th>Record</th><th>Reason</th><th>Adjustment</th><th>Status</th><th /></tr>
        </thead>
        <tbody>
          {corrections.map((correction) => (
            <tr key={correction.id}>
              <td><strong>{correction.memberName}</strong></td>
              <td><Badge tone={correction.raisedByRole === 'MEMBER' ? 'accent' : 'neutral'}>
                {correction.raisedByRole === 'MEMBER' ? 'Member' : 'Milkman'}
              </Badge></td>
              <td className="muted">{correction.entryKind} #{correction.originalEntryId}<br /><span className="subtle">{correction.proposedEntryDate}</span></td>
              <td className="muted">{correction.reason}</td>
              <td>{correction.adjustmentAmount == null ? '—' : formatMoney(correction.adjustmentAmount)}</td>
              <td><StatusBadge status={correction.status} /></td>
              <td>
                {correction.status === 'PROPOSED' ? (
                  onReview && canDecide(correction) ? (
                    <Button variant="secondary" size="sm" onClick={() => onReview(correction)}>Review</Button>
                  ) : (
                    <span className="muted">Awaiting {correction.raisedByRole === 'MEMBER' ? 'milkman' : 'member'}</span>
                  )
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CorrectionsScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [corrections, setCorrections] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState('AWAITING');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [reviewing, setReviewing] = useState(null);

  function reload() {
    return api.listCorrections({ page, size: PAGE_SIZE, status: statusFilter === 'AWAITING' ? 'PROPOSED' : statusFilter, search }, session.token)
      .then((data) => { setPageData(data); setCorrections(data?.content ?? []); })
      .catch((err) => { setPageData(null); setCorrections([]); toast(err.message, 'error'); });
  }

  useEffect(() => {
    let active = true;
    api.listCorrections({ page, size: PAGE_SIZE, status: statusFilter === 'AWAITING' ? 'PROPOSED' : statusFilter, search }, session.token)
      .then((data) => { if (active) { setPageData(data); setCorrections(data?.content ?? []); } })
      .catch((err) => { if (active) { setPageData(null); setCorrections([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [session.token, page, statusFilter, search, toast]);

  async function decideAsMilkman(id, accept) {
        try {
      await api.decideCorrectionAsMilkman(id, accept, session.token);
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <div className="page-header">
        <div>
          <p className="eyebrow">Workspace / Corrections</p>
          <h1>Corrections</h1>
          <p className="page-subtitle">Either party can propose a fix. The other party must agree before it is applied.</p>
        </div>
        <Button onClick={() => navigate('/app/corrections/new')}>New correction</Button>
      </div>
      <Card title="Proposed changes" description="Approved changes update the record itself in statements and entry lists.">
        <div className="correction-card-headers">
          <div className="search-wrap">
            <input value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(0);
                setSearch(event.target.value);
              }}
              placeholder="Search reason, #ID or member ID" aria-label="Search corrections" />
          </div>
          <div className="preset-row">
            {CORRECTION_STATUSES.map((status) => (
              <button key={status} type="button" className={statusFilter === status ? 'active' : ''}
                onClick={() => { setStatusFilter(status); setPage(0); }}>
                {status === 'ALL' ? 'All' : status === 'AWAITING' ? 'Awaiting my decision' : status.charAt(0) + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
        
        {corrections === null ? <p className="muted">Loading corrections…</p> : (
          <CorrectionTable
            corrections={corrections.filter((c) => statusFilter !== 'AWAITING'
              || (c.status === 'PROPOSED' && c.raisedByRole !== session.role))}
            onReview={setReviewing}
            canDecide={(correction) => correction.status === 'PROPOSED' && correction.raisedByRole === 'MEMBER'} />
        )}
      </Card>
      <Pagination
        page={pageData?.page ?? page} totalPages={pageData?.totalPages ?? 0}
        totalElements={pageData?.totalElements ?? 0} size={pageData?.size ?? 15}
        onChange={setPage}
      />
      <CorrectionComparison
        correction={reviewing} viewerRole="MILKMAN" onClose={() => setReviewing(null)}
        onDecide={async (id, accept) => {
          await decideAsMilkman(id, accept);
          setReviewing(null);
        }} />
    </AppLayout>
  );
}

export function CorrectionFormScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const kind = params.get('kind') ?? 'deliveries';
  const entryId = params.get('entryId');
  const fromMember = params.get('from') === 'member';
  const isMemberAccount = session.role !== 'MILKMAN';
  const memberKind = session.role === 'PRODUCER' ? 'collections' : 'deliveries';
  const [manualKind, setManualKind] = useState(kind);
  const activeKind = fromMember ? memberKind : manualKind;

  const [form, setForm] = useState({
    entryKind: fromMember
      ? (memberKind === 'collections' ? 'COLLECTION' : 'DELIVERY')
      : (kind === 'collections' ? 'COLLECTION' : 'DELIVERY'),
    originalEntryId: entryId ?? '',
    quantityMl: '',
    milkType: 'COW',
    reason: '',
  });
  const [entry, setEntry] = useState(null);
  const [busy, setBusy] = useState(false);
  const linkedDay = params.get('date') ?? todayIso();
  const [pickerDate, setPickerDate] = useState(linkedDay);
  const [pickerEntries, setPickerEntries] = useState([]);
  const memberId = params.get('memberId');

  const parsedQty = parseQuantity(form.quantityMl, 'ml', true);
  const rate = Number(entry?.ratePerLitre ?? 0);
  const originalAmount = Number(entry?.amount ?? 0);
  const hasQty = form.quantityMl !== '' && !parsedQty.error;
  const proposedAmount = hasQty ? (rate * parsedQty.ml / 1000) : 0;
  const adjustment = hasQty ? proposedAmount - originalAmount : 0;

  const loadOriginal = useCallback(async (kindValue, id) => {
    const data = fromMember
      ? await api.getMyEntry(id, session.token)
      : await api.getEntry(kindValue, id, session.token);
    setEntry(data);
    setForm((previous) => ({
      ...previous,
      originalEntryId: String(data.id),
      quantityMl: String(data.quantityMl),
      milkType: data.milkType,
    }));
  }, [session.token, fromMember]);

  function selectEntry(item) {
    setForm((previous) => ({ ...previous, entryKind: item.kind }));
    loadOriginal(activeKind, item.id).catch((err) => toast(err.message, 'error'));
  }

  useEffect(() => {
    if (entryId || !memberId) return undefined;
    let active = true;
    api.searchEntries(kind, { memberId, from: linkedDay, to: linkedDay }, session.token)
      .then((list) => {
        if (active && list?.length) loadOriginal(kind, list[list.length - 1].id);
      })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [entryId, memberId, kind, linkedDay, session.token, toast, loadOriginal]);

  useEffect(() => {
    if (entryId || !activeKind) return undefined;
    let active = true;
    const request = fromMember
      ? api.listMyEntries(pickerDate, session.token)
      : api.searchEntries(activeKind, { from: pickerDate, to: pickerDate }, session.token);
    request
      .then((list) => { if (active) setPickerEntries(list ?? []); })
      .catch((err) => { if (active) { setPickerEntries([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [entryId, fromMember, activeKind, pickerDate, session.token, toast]);

  useEffect(() => {
    if (!entryId) return undefined;
    let active = true;
    (fromMember ? api.getMyEntry(entryId, session.token) : api.getEntry(kind, entryId, session.token))
      .then((data) => {
        if (active) {
          setEntry(data);
          setForm((previous) => ({
            ...previous,
            originalEntryId: String(data.id),
            quantityMl: String(data.quantityMl),
            milkType: data.milkType,
          }));
        }
      })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [kind, entryId, fromMember, session.token, toast]);

  const update = useFieldUpdater(setForm);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.originalEntryId || form.quantityMl === '' || !form.reason.trim()) {
      toast('Choose an entry, enter a quantity (0 removes it) and give a reason.', 'error');
      return;
    }
    if (parsedQty.error) { toast(parsedQty.error, 'error'); return; }
    setBusy(true);
    try {
      const payload = {
        entryKind: form.entryKind,
        originalEntryId: Number(form.originalEntryId),
        proposedQtyMl: parsedQty.ml,
        proposedMilkType: form.milkType,
        reason: form.reason.trim(),
      };
      if (fromMember) await api.proposeMemberCorrection(payload, session.token);
      else await api.proposeCorrection(payload, session.token);
      navigate(fromMember ? '/app/my-corrections' : '/app/corrections');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (isMemberAccount && !fromMember) {
    return <Navigate to="/app" replace />;
  }

  return (
    <AppLayout session={session} onLogout={logout} section={fromMember ? 'My account' : 'Workspace'} backTo={fromMember ? '/app/my-corrections' : '/app/corrections'} backLabel="Back to corrections">
      <div className="page-header">
        <div>
          <p className="eyebrow">{fromMember ? 'My account / Corrections' : 'Workspace / Corrections'}</p>
          <h1>Propose a correction</h1>
          <p className="page-subtitle">The other party must agree before the corrected record is shown.</p>
        </div>
      </div>

      <div className="wizard-panel">
        <div className="wizard-steps" aria-label="Correction steps">
          <span className="wizard-step"><span>1</span>Select record</span>
          <span className="wizard-step"><span>2</span>Review original</span>
          <span className="wizard-step"><span>3</span>Propose changes</span>
          <span className="wizard-step"><span>4</span>Reason &amp; impact</span>
          <span className="wizard-step"><span>5</span>Submit</span>
        </div>
        <p className="wizard-note">This is a proposal. The statement stays unchanged until the other party agrees.</p>
      </div>

      <div className="split-grid">
        <Card title="Correction details" description="Pick an entry, then set the values it should have been.">
          {!entryId && (
            <div className="stack">
              <div className="form-row">
                {!fromMember && (
                  <label className="field">
                    <span>Entry type</span>
                    <div className="input-wrap">
                      <select value={activeKind} onChange={(event) => {
                        const nextKind = event.target.value;
                        setManualKind(nextKind);
                        setForm((previous) => ({ ...previous, entryKind: nextKind === 'collections' ? 'COLLECTION' : 'DELIVERY' }));
                        setPickerEntries([]);
                        setEntry(null);
                      }}>
                        <option value="deliveries">Delivery</option>
                        <option value="collections">Collection</option>
                      </select>
                    </div>
                  </label>
                )}
                <Field id="picker-date" label="Entry date" type="date" value={pickerDate}
                  onChange={(event) => setPickerDate(event.target.value)} />
              </div>
              <div className="muted">Choose the entry to correct:</div>
              {pickerEntries.length === 0 ? (
                <p className="muted">No entries found.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>ID</th><th>Member</th><th>Quantity</th><th>Milk</th><th>Amount</th><th /></tr></thead>
                    <tbody>
                      {pickerEntries.map((item) => (
                        <tr key={item.id}>
                          <td className="muted">#{item.id}</td>
                          <td>{item.memberName}</td>
                          <td>{formatQuantity(item.quantityMl)}</td>
                          <td>{item.milkType}</td>
                          <td>{formatMoney(item.amount)}</td>
                          <td><button type="button" className="link-button" onClick={() => selectEntry(item)}>Select</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          <form className="stack" onSubmit={handleSubmit}>
            <div className="form-row">
              <Field id="corr-qty" label="Correct quantity (ml)" type="number" min="0" step="any"
                value={form.quantityMl} onChange={update('quantityMl')}
                placeholder="e.g. 1000" hint="Up to 6 digits, 3 decimals. Set to 0 to remove this entry." />
              <label className="field">
                <span>Milk type</span>
                <div className="input-wrap">
                  <select value={form.milkType} onChange={update('milkType')}>
                    {MILK_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
              </label>
            </div>
            <label className="field">
              <span>Reason</span>
              <div className="input-wrap">
                <input value={form.reason} onChange={update('reason')} placeholder="e.g. Measured 1 L, recorded 2 L" maxLength={300} />
              </div>
            </label>
            {entry && hasQty && (
              <p className="correction-impact">
                {formatQuantity(entry.quantityMl)} → {formatQuantity(parsedQty.ml)}
                {' · '}Adjustment {formatMoney(adjustment)}
              </p>
            )}
            <div className="button-row">
              <Button type="submit" loading={busy}>Send proposal</Button>
              <Button variant="secondary" onClick={() => navigate(fromMember ? '/app/my-corrections' : '/app/corrections')}>Cancel</Button>
            </div>
          </form>
        </Card>

        <Card title="Changes and adjustment" description="Comparison with the recorded entry.">
          {!entry ? (
            <p className="muted">Select an entry to see the comparison.</p>
          ) : (
            <div className="comparison">
              <table className="data-table comparison-table">
                <thead><tr><th>Field</th><th>Before this correction</th><th>Proposed</th></tr></thead>
                <tbody>
                  <tr><td className="muted">Quantity</td><td>{formatQuantity(entry.quantityMl)}</td>
                    <td><strong>{hasQty ? (parsedQty.ml === 0 ? '0 ml (remove)' : formatQuantity(parsedQty.ml)) : '—'}</strong></td></tr>
                  <tr><td className="muted">Milk type</td><td>{entry.milkType}</td><td><strong>{form.milkType}</strong></td></tr>
                  <tr><td className="muted">Amount</td><td>{formatMoney(originalAmount)}</td>
                    <td><strong>{hasQty ? formatMoney(proposedAmount) : '—'}</strong></td></tr>
                </tbody>
              </table>
              <div className="comparison-adjustment">
                <span>Adjustment to balance</span>
                <strong className={adjustment < 0 ? 'credit' : 'debit'}>
                  {hasQty ? formatMoney(adjustment) : '—'}
                </strong>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}

export function MemberCorrectionsScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [corrections, setCorrections] = useState(null);
  const [statusFilter, setStatusFilter] = useState('AWAITING');
  const [reviewing, setReviewing] = useState(null);

  function load() {
    return api.myCorrections(session.token)
      .then((data) => { setCorrections(data ?? []); })
      .catch((err) => { setCorrections([]); toast(err.message, 'error'); });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.token]);

  async function decide(id, accept) {
        try {
      await api.decideCorrection(id, accept, session.token);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <AppLayout session={session} onLogout={logout} section="My account">
      <div className="page-header">
        <div>
          <p className="eyebrow">Your corrections</p>
          <h1>Corrections</h1>
          <p className="page-subtitle">Review milkman proposals, or raise your own correction.</p>
        </div>
        <Button onClick={() => navigate('/app/corrections/new?from=member')}>Raise correction</Button>
      </div>
      <Card title="Proposed changes" description="Nothing changes until the other party agrees.">
        <div className="preset-row">
          {CORRECTION_STATUSES.map((status) => (
            <button key={status} type="button" className={statusFilter === status ? 'active' : ''}
              onClick={() => setStatusFilter(status)}>
              {status === 'ALL' ? 'All' : status === 'AWAITING' ? 'Awaiting my decision' : status.charAt(0) + status.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        {corrections === null ? <p className="muted">Loading corrections…</p> : (
          <CorrectionTable
            corrections={corrections.filter((c) => {
              if (statusFilter === 'ALL') return true;
              if (statusFilter === 'AWAITING') return c.status === 'PROPOSED' && c.raisedByRole === 'MILKMAN';
              return c.status === statusFilter;
            })}
            onReview={setReviewing}
            canDecide={(correction) => correction.status === 'PROPOSED' && correction.raisedByRole === 'MILKMAN'} />
        )}
      </Card>
      <CorrectionComparison
        correction={reviewing} viewerRole="MEMBER" onClose={() => setReviewing(null)}
        onDecide={async (id, accept) => {
          await decide(id, accept);
          setReviewing(null);
        }} />
    </AppLayout>
  );
}
