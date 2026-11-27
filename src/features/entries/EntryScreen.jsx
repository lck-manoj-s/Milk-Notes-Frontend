import { Fragment, useEffect, useState } from 'react';
import { NavLink, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatDateTime, formatMoney, formatQuantity, todayIso } from '../../shared/format.js';
import { ChevronDownIcon, ChevronRightIcon, FileTextIcon, RefreshIcon } from '../../shared/Icons.jsx';
import { DeliveriesImportPanel } from './DeliveriesImportPanel.jsx';
import { CollectionsImportPanel } from './CollectionsImportPanel.jsx';
import { Alert, AppLayout, Badge, Button, Card, ConfirmDialog } from '../../shared/ui.jsx';

const KINDS = {
  deliveries: { label: 'Deliveries', memberLabel: 'Consumer', members: 'consumers' },
  collections: { label: 'Collections', memberLabel: 'Producer', members: 'producers' },
};

const emptyRow = () => ({ quantity: '', unit: 'L', milkType: 'COW' });

function localIso(date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

const TODAY = todayIso();
const NOW = Date.now();
const ONE_MONTH_BACK = localIso(new Date(new Date().setMonth(new Date().getMonth() - 1)));

export function EntryRoute({ kind }) {
  return <EntryScreen key={kind} kind={kind} />;
}

export function EntryScreen({ kind }) {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const config = KINDS[kind];

  const [date, setDate] = useState(TODAY);
  const [dateError, setDateError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [rates, setRates] = useState([]);
  const [rows, setRows] = useState({});
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  async function load() {
    const [summaryData, rateData] = await Promise.all([
      api.memberEntrySummary(kind, date, session.token),
      api.listRates({ page: 0, size: 1000 }, session.token),
    ]);
    setSummary(summaryData ?? []);
    setRates(rateData?.content ?? []);
    setRows({});
  }

  function handleBackFromImport() {
    setImportOpen(false);
    load();
  }

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    Promise.all([
      api.memberEntrySummary(kind, date, session.token),
      api.listRates({ page: 0, size: 1000 }, session.token),
    ])
      .then(([summaryData, rateData]) => {
        if (active) {
          setSummary(summaryData ?? []);
          setRates(rateData?.content ?? []);
          setRows({});
              }
      })
      .catch((err) => { if (active) { setSummary([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [kind, date, session.token, config, toast]);

  if (!config) return <Navigate to="/app/deliveries" replace />;

  function changeDate(value) {
    setDateError(null);
    if (value > TODAY) {
      setDateError('Future dates are not allowed.');
      return;
    }
    if (value < ONE_MONTH_BACK) {
      setDateError('Only dates up to one month back are allowed.');
      return;
    }
    setDate(value);
  }

  function updateRow(memberId, field, value) {
    setRows((previous) => ({
      ...previous,
      [memberId]: { ...(previous[memberId] ?? emptyRow()), [field]: value },
    }));
  }

  function preview(member, row) {
    const rateType = member.isMilkman ? 'EXCHANGE' : (kind === 'deliveries' ? 'SALE' : 'PURCHASE');
    const rate = rates.find((item) => {
      if (item.type !== rateType || item.milkType !== row.milkType) return false;
      const from = new Date(item.effectiveFrom);
      const to = item.effectiveTo ? new Date(item.effectiveTo) : null;
      return from.getTime() <= NOW && (!to || to.getTime() > NOW);
    });
    if (!rate || !row.quantity || Number(row.quantity) <= 0) return null;
    const ml = row.unit === 'L' ? Number(row.quantity) * 1000 : Number(row.quantity);
    return { rate: rate.ratePerLitre, amount: (Number(rate.ratePerLitre) * ml / 1000).toFixed(2) };
  }

  const relevantRateTypes = kind === 'deliveries' ? ['SALE', 'EXCHANGE'] : ['PURCHASE', 'EXCHANGE'];
  const activeRates = rates.filter((item) => {
    if (!relevantRateTypes.includes(item.type)) return false;
    const from = new Date(item.effectiveFrom);
    const to = item.effectiveTo ? new Date(item.effectiveTo) : null;
    return from.getTime() <= NOW && (!to || to.getTime() > NOW);
  });

  function saveAll() {
    if (date < TODAY) {
      setPendingAction({ type: 'all' });
      return;
    }
    executeSaveAll();
  }

  async function executeSaveAll() {
    const toSave = (summary ?? []).flatMap((member) => {
      const row = rows[member.memberId];
      if (!row?.quantity || Number(row.quantity) <= 0) return [];
      return [{
        memberId: member.memberId,
        quantityMl: row.unit === 'L' ? Math.round(Number(row.quantity) * 1000) : Math.round(Number(row.quantity)),
        milkType: row.milkType,
      }];
    });
    if (toSave.length === 0) {
      toast('Enter a quantity in at least one row.', 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await api.saveBatchEntries(kind, { entryDate: date, rows: toSave }, session.token);
      if (result.errors?.length) {
        toast(result.errors.map((e) => `Row ${e.index + 1}: ${e.message}`).join(' · '), 'error');
      } else {
        toast(`${result.created.length} ${kind} saved.`);
        await load();
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function saveRow(member) {
    if (date < TODAY) {
      setPendingAction({ type: 'row', member });
      return;
    }
    executeSaveRow(member);
  }

  function confirmPending() {
    const action = pendingAction;
    setPendingAction(null);
    if (action?.type === 'all') executeSaveAll();
    else if (action?.type === 'row') executeSaveRow(action.member);
  }

  async function executeSaveRow(member) {
    const row = rows[member.memberId];
    const quantity = Number(row?.quantity);
    if (!quantity || quantity <= 0) {
      toast('Enter a quantity greater than zero.', 'error');
      return;
    }
    setBusy(true);
    try {
      await api.createEntry(kind, {
        memberId: member.memberId,
        quantityMl: row.unit === 'L' ? Math.round(quantity * 1000) : Math.round(quantity),
        milkType: row.milkType,
        entryDate: date,
      }, session.token);
      toast(`Entry saved for ${member.name}.`);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const importLabel = kind === 'deliveries' ? 'deliveries'
        : kind === 'collections' ? 'collections' : null;

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <div className="page-header">
        <div>
          <p className="eyebrow">Workspace / Daily entry</p>
          <h1>{config.label}</h1>
          <p className="page-subtitle">Fill quantities in the grid and save everything at once, or row by row.</p>
        </div>
        {importLabel && (
          <div className="button-row">
            {importOpen ? (
              <Button variant="secondary" onClick={handleBackFromImport}>Back to {importLabel}</Button>
            ) : (
              <Button variant="secondary" icon={FileTextIcon}
                onClick={() => setImportOpen(true)}>Import {importLabel}</Button>
            )}
          </div>
        )}
      </div>

      {importOpen ? (
        kind === 'deliveries'
          ? <DeliveriesImportPanel onClose={handleBackFromImport} />
          : <CollectionsImportPanel onClose={handleBackFromImport} />
      ) : (
      <>
      <div className="tabs" role="tablist">
        <NavLink to="/app/deliveries" className={({ isActive }) => (isActive ? 'active' : '')}>Deliveries</NavLink>
        <NavLink to="/app/collections" className={({ isActive }) => (isActive ? 'active' : '')}>Collections</NavLink>
      </div>

      <div className="entry-toolbar">
        <label className="field">
          <span>Entry date</span>
          <div className="input-wrap">
            <input type="date" value={date} max={TODAY} min={ONE_MONTH_BACK}
              onChange={(event) => changeDate(event.target.value)} />
          </div>
        </label>
        <div className="toolbar-actions">
          <Button onClick={saveAll} loading={busy}>Save all</Button>
          <Button variant="secondary" icon={FileTextIcon}
            onClick={() => navigate(`/app/records/${kind}`)}>View recorded entries</Button>
        </div>
      </div>

      {dateError && <Alert tone="error" title="Invalid date">{dateError}</Alert>}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Confirm the entry date"
        description={`You are recording milk for ${date}. Please confirm this date is correct before saving.`}
        confirmLabel="Confirm and save" tone="primary" busy={busy}
        onConfirm={confirmPending} onClose={() => setPendingAction(null)}
      />

      <Card title={`${config.label} grid`}
        description="One row per member. Enter a quantity and save."
        action={
          activeRates.length > 0 ? (
            <div className="rate-strip" role="note" aria-label="Current rates">
              {activeRates.map((rate) => (
                <span className="rate-chip" key={rate.id}>
                  <Badge tone={rate.type === 'EXCHANGE' ? 'accent' : 'neutral'}>{rate.type}</Badge>
                  <strong>{rate.milkType}</strong>
                  <span>{formatMoney(rate.ratePerLitre)}/L</span>
                </span>
              ))}
            </div>
          ) : null
        }>
        {summary === null ? (
          <p className="muted">Loading members…</p>
        ) : summary.length === 0 ? (
          <div className="empty-state"><h4>No members yet</h4><p className="muted">Add members first, then record their milk.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table entry-grid">
              <thead>
                <tr>
                  <th>Member</th><th>Today</th><th>Unit</th>
                  <th>Quantity</th><th>Milk type</th><th>Amount</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((member) => {
                  const row = rows[member.memberId] ?? emptyRow();
                  const previewData = preview(member, row);
                  return (
                    <tr key={member.memberId}>
                      <td data-label="Member"><strong>{member.name}</strong></td>
                      <td data-label="Already recorded">{formatQuantity(member.todayQuantityMl ?? 0)}</td>
                      <td data-label="Unit">
                        <select value={row.unit} onChange={(event) => updateRow(member.memberId, 'unit', event.target.value)}
                          aria-label={`Unit for ${member.name}`}>
                          <option value="L">L</option>
                          <option value="ml">ml</option>
                        </select>
                      </td>
                      <td data-label="Quantity">
                        <input type="number" min="0" step="0.1" value={row.quantity}
                          onChange={(event) => updateRow(member.memberId, 'quantity', event.target.value)}
                          placeholder="0" aria-label={`Quantity for ${member.name}`} />
                      </td>
                      <td data-label="Milk type">
                        <select value={row.milkType} onChange={(event) => updateRow(member.memberId, 'milkType', event.target.value)}
                          aria-label={`Milk type for ${member.name}`}>
                          <option value="COW">Cow</option>
                          <option value="BUFFALO">Buffalo</option>
                        </select>
                      </td>
                      <td data-label="Amount" className="muted">{previewData ? formatMoney(previewData.amount) : '—'}</td>
                      <td>
                        <div className="row-actions">
                          <Button variant="primary" size="sm" onClick={() => saveRow(member)}>Save row</Button>
                          {member.todayQuantityMl > 0 && (
                            <Button variant="secondary" size="sm" icon={RefreshIcon}
                              onClick={() => navigate(`/app/corrections/new?kind=${kind}&memberId=${member.memberId}&date=${date}`)}>
                              Correct
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </>
      )}
    </AppLayout>
  );
}

export function RecordedEntriesRoute({ kind }) {
  return <RecordedEntriesScreen key={kind} kind={kind} />;
}

export function RecordedEntriesScreen({ kind }) {
  const { session, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const config = KINDS[kind];
  const [date, setDate] = useState(TODAY);
  const [dateError, setDateError] = useState(null);
  const [entries, setEntries] = useState(null);
  const [loadedDate, setLoadedDate] = useState(null);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    api.listEntries(kind, date, session.token)
      .then((data) => { if (active) { setEntries(data ?? []); setLoadedDate(date); } })
      .catch((err) => { if (active) { setEntries([]); setLoadedDate(date); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [kind, date, session.token, config, toast]);

  if (!config) return <Navigate to="/app/deliveries" replace />;

  function changeDate(value) {
    setDateError(null);
    if (value > TODAY) { setDateError('Future dates are not allowed.'); return; }
    if (value < ONE_MONTH_BACK) { setDateError('Only dates up to one month back are allowed.'); return; }
    setDate(value);
  }

  const term = search.trim().toLowerCase();
  const visible = (entries ?? []).filter((entry) =>
    !term || entry.memberName.toLowerCase().includes(term) || `#${entry.id}`.includes(term));

  const byMember = new Map();
  visible.forEach((entry) => {
    if (!byMember.has(entry.memberId)) {
      byMember.set(entry.memberId, { memberId: entry.memberId, name: entry.memberName, entries: [] });
    }
    byMember.get(entry.memberId).entries.push(entry);
  });
  const groups = [...byMember.values()].map((group) => {
    const totalQty = group.entries.reduce((sum, entry) => sum + Number(entry.quantityMl), 0);
    const totalAmount = group.entries.reduce((sum, entry) => sum + Number(entry.amount), 0);
    return {
      ...group,
      totalQty,
      totalAmount,
      avgRate: totalQty ? totalAmount / (totalQty / 1000) : 0,
      hasCorrected: group.entries.some((entry) => entry.corrected),
    };
  });
  const grandQty = groups.reduce((sum, group) => sum + group.totalQty, 0);
  const grandAmount = groups.reduce((sum, group) => sum + group.totalAmount, 0);

  function toggle(memberId) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  }

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace"
      backTo={`/app/${kind}`} backLabel={`Back to ${config.label.toLowerCase()}`}>
      <div className="page-header">
        <div>
          <p className="eyebrow">Workspace / {config.label}</p>
          <h1>Recorded {config.label.toLowerCase()}</h1>
          <p className="page-subtitle">Grouped by member with daily totals. No new entries can be added here.</p>
        </div>
        <Button variant="secondary" icon={FileTextIcon} onClick={() => navigate(`/app/${kind}`)}>
          Back to entry grid
        </Button>
      </div>

      <div className="entry-toolbar">
        <label className="field">
          <span>Entry date</span>
          <div className="input-wrap">
            <input type="date" value={date} max={TODAY} min={ONE_MONTH_BACK}
              onChange={(event) => changeDate(event.target.value)} />
          </div>
        </label>
        <div className="search-wrap">
          <input value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder="Search member or #ID" aria-label="Search entries" />
        </div>
        <div className="toolbar-actions">
          <Button variant="secondary" size="sm"
            onClick={() => setExpanded(new Set(groups.map((group) => group.memberId)))}>
            Expand all
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setExpanded(new Set())}>Collapse all</Button>
        </div>
      </div>

      {dateError && <Alert tone="error" title="Invalid date">{dateError}</Alert>}
      {date < TODAY && !dateError && (
        <Alert tone="info" title="Past date selected">Viewing entries for <strong>{date}</strong>.</Alert>
      )}

      <Card title={`${config.label} on ${date}`} description="Click a member to see their individual entries.">
        {entries === null || loadedDate !== date ? (
          <p className="muted">Loading entries…</p>
        ) : visible.length === 0 ? (
          <div className="empty-state"><h4>No entries</h4><p className="muted">Nothing recorded for this date.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table grouped-table">
              <thead>
                <tr><th>Entry</th><th>Time</th><th>Quantity</th><th>Milk</th><th>Rate</th><th>Amount</th><th /></tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Fragment key={group.memberId}>
                    <tr className="group-row" onClick={() => toggle(group.memberId)}>
                      <td colSpan={2}>
                        <span className="group-chevron">
                          {expanded.has(group.memberId)
                            ? <ChevronDownIcon size={15} /> : <ChevronRightIcon size={15} />}
                        </span>
                        <strong>{group.name}</strong>{' '}
                        <span className="muted">({group.entries.length})</span>
                        {group.hasCorrected && <Badge tone="success">Corrected</Badge>}
                      </td>
                      <td><strong>{formatQuantity(group.totalQty)}</strong></td>
                      <td className="muted">avg {formatMoney(group.avgRate)}/L</td>
                      <td />
                      <td><strong>{formatMoney(group.totalAmount)}</strong></td>
                      <td />
                    </tr>
                    {expanded.has(group.memberId) && group.entries.map((entry) => (
                      <tr className="detail-row" key={entry.id}>
                        <td className="muted">↳ #{entry.id}</td>
                        <td className="muted">{formatDateTime(entry.entryAt)}</td>
                        <td>
                          {formatQuantity(entry.quantityMl)}{' '}
                          {entry.corrected && <Badge tone="success">Corrected</Badge>}
                        </td>
                        <td>{entry.milkType}</td>
                        <td className="muted">{formatMoney(entry.ratePerLitre)}/L</td>
                        <td><strong>{formatMoney(entry.amount)}</strong></td>
                        <td>
                          <Button variant="secondary" size="sm" icon={RefreshIcon}
                            onClick={() => navigate(`/app/corrections/new?kind=${kind}&entryId=${entry.id}`)}>
                            Correct
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
                <tr className="total-row">
                  <td colSpan={2}><strong>Total ({visible.length} entries)</strong></td>
                  <td><strong>{formatQuantity(grandQty)}</strong></td>
                  <td colSpan={2} />
                  <td><strong>{formatMoney(grandAmount)}</strong></td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppLayout>
  );
}
