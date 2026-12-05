import { useEffect, useState } from 'react';
import { MILK_TYPES, PAGE_SIZE } from '../../shared/constants.js';
import { useFieldUpdater } from '../../shared/hooks.js';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatMoney, toDateInput } from '../../shared/format.js';
import { PlusIcon, RefreshIcon } from '../../shared/Icons.jsx';
import { Pagination } from '../../shared/Pagination.jsx';
import { RatesImportPanel } from './RatesImportPanel.jsx';
import { Alert, AppLayout, Badge, Button, Card, ConfirmDialog, Drawer, Field, FormSection, PageHeader } from '../../shared/ui.jsx';

const TODAY_INPUT = toDateInput();

const emptyForm = () => ({
  type: 'SALE', milkType: 'COW', ratePerLitre: '',
  effectiveFrom: TODAY_INPUT, effectiveTo: '',
});

export function RatesScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const [rates, setRates] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState('active');
  const [restarting, setRestarting] = useState(false);
  const [replacing, setReplacing] = useState(null);
  const [replaceDrawerOpen, setReplaceDrawerOpen] = useState(false);
  const [endingRate, setEndingRate] = useState(null);
  const [replaceConfirm, setReplaceConfirm] = useState(false);
  const [replaceForm, setReplaceForm] = useState({ newRatePerLitre: '', effectiveFrom: '' });
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  function load() {
    return api.listRates({ tab, page, size: PAGE_SIZE }, session.token)
      .then((data) => { setPageData(data); setRates(data?.content ?? []); })
      .catch((err) => { setRates([]); toast(err.message, 'error'); });
  }

  function handleBackFromImport() {
    setImportOpen(false);
    load();
  }

  useEffect(() => {
    let active = true;
    api.listRates({ tab, page, size: PAGE_SIZE }, session.token)
      .then((data) => { if (active) { setPageData(data); setRates(data?.content ?? []); } })
      .catch((err) => { if (active) { setRates([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [session.token, tab, page, toast]);

  const update = useFieldUpdater(setForm);

  function openAdd() {
    setRestarting(false);
    setForm({ ...emptyForm(), effectiveFrom: toDateInput() });
        setDrawerOpen(true);
  }

  function openRestart(rate) {
    setRestarting(true);
    setForm({
      type: rate.type,
      milkType: rate.milkType,
      ratePerLitre: String(rate.ratePerLitre),
      // Use the current time, not a value captured when the page loaded —
      // otherwise the new rate overlaps the old one's end time.
      effectiveFrom: toDateInput(rate.effectiveFrom),
      effectiveTo: '',
    });
        setDrawerOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.ratePerLitre || Number(form.ratePerLitre) <= 0) {
      toast('Enter a rate greater than zero.', 'error');
      return;
    }
        setBusy(true);
    try {
      await api.createRate({
        type: form.type,
        milkType: form.milkType,
        ratePerLitre: Number(form.ratePerLitre),
        effectiveFrom: form.effectiveFrom,
        ...(form.effectiveTo ? { effectiveTo: form.effectiveTo } : {}),
      }, session.token);
      setForm(emptyForm());
      setRestarting(false);
      setDrawerOpen(false);
      if (tab === 'history') setTab('active');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function openReplace(rate) {
    setReplaceForm({
      newRatePerLitre: String(rate.ratePerLitre),
      effectiveFrom: toDateInput(rate.effectiveFrom),
    });
    setReplacing(rate);
    setReplaceDrawerOpen(true);
  }

  function handleReplace(event) {
    event.preventDefault();
    if (!replaceForm.newRatePerLitre || Number(replaceForm.newRatePerLitre) <= 0 || !replaceForm.effectiveFrom) {
      toast('Enter a new rate and an effective date.', 'error');
      return;
    }
    // Close the form before showing the confirmation so overlays never stack.
    setReplaceDrawerOpen(false);
    setReplaceConfirm(true);
  }

  async function confirmReplace() {
    setReplaceConfirm(false);
    if (!replacing) return;
    setBusy(true);
    try {
      const result = await api.replaceRate(replacing.id, {
        newRatePerLitre: Number(replaceForm.newRatePerLitre),
        effectiveFrom: replaceForm.effectiveFrom,
      }, session.token);
      toast(`Rate replaced. ${result.entriesRecomputed} entries recomputed across ${result.membersAffected} members.`);
      setReplacing(null);
      setTab('active');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleEnd() {
    if (!endingRate) return;
    setBusy(true);
    try {
      await api.endRate(endingRate.id, new Date().toISOString(), session.token);
      toast('Rate ended. It remains available in history.');
      setEndingRate(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const visibleRates = rates ?? [];

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <PageHeader
        eyebrow="Workspace / Rates"
        title="Rates"
        subtitle="Effective-dated rates. Entries automatically use the rate for their date."
        action={
          <div className="button-row">
            <Button icon={PlusIcon} onClick={openAdd}>Add rate</Button>
            {importOpen ? (
              <Button variant="secondary" onClick={handleBackFromImport}>Back to rates</Button>
            ) : (
              <Button variant="secondary" onClick={() => setImportOpen(true)}>Import rates</Button>
            )}
          </div>
        }
      />

      {importOpen ? (
        <RatesImportPanel onClose={handleBackFromImport} />
      ) : (
      <>
      <div className="tabs" role="tablist">
        <button type="button" className={tab === 'active' ? 'active' : ''} onClick={() => { setTab('active'); setPage(0); }}>
          Active rates
        </button>
        <button type="button" className={tab === 'history' ? 'active' : ''} onClick={() => { setTab('history'); setPage(0); }}>
          History
        </button>
      </div>

      <Card title={tab === 'active' ? 'Active rates' : 'Rate history'}
        description={tab === 'active'
          ? 'Rates currently used by new entries. Ending a rate keeps it in history.'
          : 'Ended rates kept as an audit trail. Restart creates a new active record.'}>
        {rates === null ? (
          <p className="muted">Loading rates…</p>
        ) : visibleRates.length === 0 ? (
          <div className="empty-state">
            <h4>{tab === 'active' ? 'No active rates' : 'No history yet'}</h4>
            <p className="muted">{tab === 'active'
              ? 'Add a rate before recording entries.'
              : 'Ended rates will appear here.'}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Type</th><th>Milk</th><th>Per litre</th><th>From</th><th>To</th><th /></tr></thead>
              <tbody>
                {visibleRates.map((rate) => (
                  <tr key={rate.id}>
                    <td><Badge tone={rate.type === 'EXCHANGE' ? 'accent' : 'neutral'}>{rate.type}</Badge></td>
                    <td>{rate.milkType}</td>
                    <td><strong>{formatMoney(rate.ratePerLitre)}</strong></td>
                    <td className="muted">{rate.effectiveFrom}</td>
                    <td className="muted">{rate.effectiveTo ?? 'Open'}</td>
                    <td>
                      {tab === 'active' ? (
                        <div className="button-row">
                          <Button variant="secondary" size="sm" icon={RefreshIcon}
                            onClick={() => openReplace(rate)}>Replace</Button>
                          <Button variant="danger" size="sm" onClick={() => setEndingRate(rate)}>End</Button>
                        </div>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => openRestart(rate)}>Restart</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </>
      )}

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}
        title={restarting ? 'Restart rate' : 'Add a rate'}>
        <form className="stack" onSubmit={handleSubmit}>
          <FormSection title="Rate details"
            hint="Purchase applies to milk collected from producers. Sale applies to milk delivered to consumers. Exchange applies when the member is also a milkman.">
            <div className="form-row">
              <label className="field">
                <span>Transaction type</span>
                <div className="input-wrap">
                  <select value={form.type} onChange={update('type')}>
                    <option value="PURCHASE">Purchase</option>
                    <option value="SALE">Sale</option>
                    <option value="EXCHANGE">Exchange</option>
                  </select>
                </div>
              </label>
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
            <Field id="rate-value" label={<span>Rate per litre <span className="opt">₹ / L</span></span>}
              type="number" step="0.01" min="0.01" value={form.ratePerLitre}
              onChange={update('ratePerLitre')} placeholder="e.g. 45.50" />
          </FormSection>
          <FormSection title="Validity">
            <Field id="rate-from" label="Effective from" type="date" value={form.effectiveFrom} onChange={update('effectiveFrom')} />
            <Field id="rate-to" label={<span>Effective to <span className="opt">Optional</span></span>}
              type="date" value={form.effectiveTo} onChange={update('effectiveTo')}
              hint="Leave empty for an ongoing rate. Ending a rate keeps its history." />
          </FormSection>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>{restarting ? 'Create replacement rate' : 'Add rate'}</Button>
          </div>
        </form>
      </Drawer>
      <Pagination
        page={pageData?.page ?? page} totalPages={pageData?.totalPages ?? 0}
        totalElements={pageData?.totalElements ?? 0} size={pageData?.size ?? 15}
        onChange={setPage}
      />

      <ConfirmDialog
        open={replaceConfirm}
        title="Replace rate and recalculate history?"
        description={`All non-empty ${replacing?.type?.toLowerCase()} ${replacing?.milkType?.toLowerCase()} entries from ${replaceForm.effectiveFrom} will be recalculated at ₹${replaceForm.newRatePerLitre}/L, and affected member balances updated. This cannot be undone.`}
        confirmLabel="Replace and recalculate" tone="danger" busy={busy}
        onConfirm={confirmReplace} onClose={() => setReplaceConfirm(false)}
      />

      <ConfirmDialog
        open={Boolean(endingRate)}
        title="End this rate?"
        description={`The ${endingRate?.type?.toLowerCase()} rate of ₹${endingRate?.ratePerLitre}/L will stop applying to new entries. Existing records and rate history are kept.`}
        confirmLabel="End rate" tone="danger" busy={busy}
        onConfirm={handleEnd} onClose={() => setEndingRate(null)}
      />

      <Drawer open={replaceDrawerOpen} onClose={() => setReplaceDrawerOpen(false)} title="Replace rate">
        {replacing && (
          <form className="stack" onSubmit={handleReplace}>
            <Alert tone="info" title="This changes past calculations">
              All non-empty {replacing.type.toLowerCase()} {replacing.milkType.toLowerCase()} entries from the
              effective date will be recalculated at the new rate, and member balances updated.
            </Alert>
            <p className="muted">
              Current: {formatMoney(replacing.ratePerLitre)}/L from {replacing.effectiveFrom}
            </p>
            <Field id="replace-rate" label="New rate per litre (₹)" type="number" step="0.01" min="0.01"
              value={replaceForm.newRatePerLitre}
              onChange={(event) => setReplaceForm((previous) => ({ ...previous, newRatePerLitre: event.target.value }))} />
            <Field id="replace-from" label="Effective from" type="date" value={replaceForm.effectiveFrom}
              onChange={(event) => setReplaceForm((previous) => ({ ...previous, effectiveFrom: event.target.value }))} />
            <div className="button-row">
              <Button type="submit" loading={busy}>Replace and recompute</Button>
              <Button variant="secondary" onClick={() => setReplaceDrawerOpen(false)}>Cancel</Button>
            </div>
          </form>
        )}
      </Drawer>
    </AppLayout>
  );
}
