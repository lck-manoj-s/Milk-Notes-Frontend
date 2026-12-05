import { useEffect, useState } from 'react';
import { PAGE_SIZE } from '../../shared/constants.js';
import { useFieldUpdater } from '../../shared/hooks.js';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatDateTime, formatMoney, todayIso } from '../../shared/format.js';
import { PlusIcon } from '../../shared/Icons.jsx';
import { Pagination } from '../../shared/Pagination.jsx';
import { AppLayout, Badge, Button, Card, Drawer, Field, PageHeader } from '../../shared/ui.jsx';

const DIRECTIONS = {
  PAID_TO_PRODUCER: { label: 'Paid to producers', memberLabel: 'Producer', members: 'producers' },
  RECEIVED_FROM_CONSUMER: { label: 'Received from consumers', memberLabel: 'Consumer', members: 'consumers' },
};

const emptyForm = (date) => ({ memberId: '', amount: '', method: 'CASH', reference: '', paymentDate: date });

export function PaymentsScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const [direction, setDirection] = useState('PAID_TO_PRODUCER');
  const [date, setDate] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [payments, setPayments] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [page, setPage] = useState(0);
  const [members, setMembers] = useState(null);
  const [form, setForm] = useState(emptyForm(todayIso()));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const config = DIRECTIONS[direction];

  function load() {
    return Promise.all([
      api.listPayments({ date: date || null, from: from || null, to: to || null, direction, page, size: PAGE_SIZE }, session.token),
      api.listAllMembers(config.members, session.token),
    ])
      .then(([p, m]) => { setPageData(p); setPayments(p?.content ?? []); setMembers(m?.content ?? m ?? []); })
      .catch((err) => { setPayments([]); setMembers([]); toast(err.message, 'error'); });
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listPayments({ date: date || null, from: from || null, to: to || null, direction, page, size: PAGE_SIZE }, session.token),
      api.listAllMembers(config.members, session.token),
    ])
      .then(([p, m]) => {
        if (active) { setPageData(p); setPayments(p?.content ?? []); setMembers(m?.content ?? m ?? []); }
      })
      .catch((err) => { if (active) { setPayments([]); setMembers([]); toast(err.message, 'error'); } });
    return () => { active = false; };
  }, [session.token, direction, date, from, to, page, config, toast]);

  const update = useFieldUpdater(setForm);

  const selectedMember = (members ?? []).find((member) => String(member.id) === String(form.memberId));
  const availableBalance = Number(selectedMember?.balance ?? 0);
  const balanceLabel = config.members === 'producers' ? 'Payable to producer' : 'Receivable from consumer';
  const amount = Number(form.amount);
  const amountProblem = form.amount === '' || !Number.isFinite(amount) || amount <= 0
    ? null
    : availableBalance <= 0
      ? 'No amount is due from this member.'
      : amount > availableBalance
        ? `Amount cannot exceed the balance of ${formatMoney(availableBalance)}.`
        : null;

  function openDrawer() {
    setForm(emptyForm(todayIso()));
    setDrawerOpen(true);
    api.listAllMembers(config.members, session.token)
      .then((data) => setMembers(data?.content ?? data ?? []))
      .catch(() => {});
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.memberId || !amount || amount <= 0) {
      toast('Choose a member and enter an amount greater than zero.', 'error');
      return;
    }
    if (amountProblem) {
      toast(amountProblem, 'error');
      return;
    }
    setBusy(true);
    try {
      await api.createPayment({
        direction,
        memberId: Number(form.memberId),
        amount,
        method: form.method,
        reference: form.reference.trim() || null,
        paymentDate: form.paymentDate || null,
      }, session.token);
      setDrawerOpen(false);
      toast('Payment saved.');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const safePayments = payments ?? [];
  const total = safePayments.reduce((sum, payment) => sum + Number(payment.amount), 0);

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <PageHeader
        eyebrow="Workspace / Payments"
        title="Payments"
        subtitle="Record settlements with producers and consumers."
        action={<Button icon={PlusIcon} onClick={openDrawer}>Record payment</Button>}
      />

      <div className="tabs" role="tablist">
        {Object.entries(DIRECTIONS).map(([key, value]) => (
          <button key={key} type="button" className={direction === key ? 'active' : ''}
            onClick={() => setDirection(key)}>{value.label}</button>
        ))}
      </div>

      <div className="entry-toolbar">
            <label className="field">
              <span>Exact date (optional)</span>
              <div className="input-wrap">
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </div>
            </label>
            <label className="field">
              <span>From</span>
              <div className="input-wrap">
                <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </div>
            </label>
            <label className="field">
              <span>To</span>
              <div className="input-wrap">
                <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </div>
            </label>
            {(from || to) && (
              <Button variant="secondary" onClick={() => { setFrom(''); setTo(''); }}>Clear range</Button>
            )}
          </div>

          <Card title={config.label} description="Payments in the selected period."
            action={<Badge tone="accent">{formatMoney(total)}</Badge>}>
            {payments === null ? (
              <p className="muted">Loading payments…</p>
            ) : safePayments.length === 0 ? (
              <div className="empty-state"><h4>No payments found</h4><p className="muted">Try a different date range.</p></div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Date</th><th>{config.memberLabel}</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead>
                  <tbody>
                    {safePayments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="muted">{payment.paymentDate ?? formatDateTime(payment.paidAt)}</td>
                        <td><strong>{payment.memberName}</strong></td>
                        <td><strong>{formatMoney(payment.amount)}</strong></td>
                        <td><Badge tone={payment.method === 'UPI' ? 'accent' : 'neutral'}>{payment.method}</Badge></td>
                        <td className="muted">{payment.reference ?? '—'}</td>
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

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Record payment">
        <form className="stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>{config.memberLabel}</span>
            <div className="input-wrap">
              <select value={form.memberId} onChange={update('memberId')}>
                <option value="">Select {config.memberLabel.toLowerCase()}</option>
                {(members ?? []).filter((member) => member.active).map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
            </div>
            {selectedMember && (
              <p className="muted">{balanceLabel}: <strong>{formatMoney(selectedMember.balance)}</strong></p>
            )}
          </label>
          <div className="form-row">
            <Field id="payment-amount" label="Amount (₹)" type="number" step="0.01" min="0.01"
              max={availableBalance > 0 ? availableBalance : 0}
              error={amountProblem ?? undefined}
              value={form.amount} onChange={update('amount')} placeholder="e.g. 500" />
            <label className="field">
              <span>Method</span>
              <div className="input-wrap">
                <select value={form.method} onChange={update('method')}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                </select>
              </div>
            </label>
          </div>
          <Field id="payment-date" label="Payment date" type="date" value={form.paymentDate} onChange={update('paymentDate')} />
          <Field id="payment-reference" label={<span>Reference <span className="opt">Optional</span></span>}
            value={form.reference} onChange={update('reference')} placeholder="e.g. UPI ref or note" />
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save payment</Button>
          </div>
        </form>
      </Drawer>
    </AppLayout>
  );
}
