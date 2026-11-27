import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { statementLabels } from './statementLabels.js';
import { formatMoney, todayIso } from '../../shared/format.js';
import { AppLayout, Badge, Button, Card, Field } from '../../shared/ui.jsx';

function monthStart() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
}

export function StatementSummary({ statement, viewer = 'MILKMAN' }) {
  if (!statement) return null;
  const labels = statementLabels(statement.memberType, viewer);
  return (
    <div className="statement-summary">
      <div><span>Opening balance</span><strong>{formatMoney(statement.openingBalance)}</strong></div>
      <div><span>{labels.movement}</span><strong>{formatMoney(statement.closingBalance - statement.openingBalance)}</strong></div>
      <div><span>{labels.balance}</span><strong className="amount">{formatMoney(statement.closingBalance)}</strong></div>
    </div>
  );
}

export function StatementView({
  statement, loading, memberLabel, showRaise = false, showCorrect = false,
  viewer = 'MILKMAN', showSummary = true,
}) {
  if (loading) return <p className="muted">Loading statement…</p>;
  if (!statement) {
    return (
      <div className="empty-state">
        <h4>No statement selected</h4>
        <p className="muted">Choose a {memberLabel ?? 'member'} and a date range to view their statement.</p>
      </div>
    );
  }

  function displayDescription(row) {
    let text = row.description ?? '';
    text = text.replace(/\s*\(corrected\)\s*/i, ' ');
    if (viewer === 'MEMBER') text = text.replace(/^Delivery\s*·\s*/i, '');
    return text.trim();
  }

  return (
    <div className="statement">
      {showSummary && <StatementSummary statement={statement} viewer={viewer} />}
      {statement.rows.length === 0 ? (
        <p className="muted">No activity in this period.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>ID</th><th>Date</th><th>Description</th><th>Amount</th><th>Running balance</th>{(showRaise || showCorrect) && <th />}</tr>
            </thead>
            <tbody>
              {statement.rows.map((row, index) => (
                <tr key={`${row.date}-${index}`}>
                  <td className="muted">{row.entryId ? `#${row.entryId}` : '—'}</td>
                  <td className="muted">{row.date}</td>
                  <td>
                    <span className="entry-description">{displayDescription(row)}</span>
                    {row.corrected && (
                      <span className="corrected-label"
                        title="This record was corrected after an agreed correction. The values shown are the corrected ones.">
                        <Badge tone="success">Corrected</Badge>
                      </span>
                    )}
                  </td>
                  <td className={row.amount < 0 ? 'credit' : 'debit'}>{formatMoney(row.amount)}</td>
                  <td><strong>{formatMoney(row.balance)}</strong></td>
                  {(showRaise || showCorrect) && (
                    <td>
                      {row.entryId && (
                        <Link className="link-button"
                          to={`/app/corrections/new?kind=${row.type === 'DELIVERY' ? 'deliveries' : 'collections'}&entryId=${row.entryId}&qty=${row.quantityMl ?? ''}&milk=${row.milkType ?? 'COW'}&date=${row.date}${showRaise ? '&from=member' : ''}`}>
                          {showRaise ? 'Raise correction' : 'Correct'}
                        </Link>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function StatementScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const [type, setType] = useState('consumers');
  const [members, setMembers] = useState(null);
  const [memberId, setMemberId] = useState('');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(todayIso);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api.listAllMembers(type, session.token)
      .then((data) => { if (active) setMembers(data?.content ?? []); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [type, session.token, toast]);

  async function load() {
    if (!memberId) {
      toast('Choose a member first.', 'error');
      return;
    }
        setLoading(true);
    try {
      setStatement(await api.memberStatement(type, memberId, from, to, session.token));
    } catch (err) {
      toast(err.message, 'error');
      setStatement(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <div className="page-header">
        <div>
          <p className="eyebrow">Workspace / Reports</p>
          <h1>Statements</h1>
          <p className="page-subtitle">A running balance of milk entries and payments for a member.</p>
        </div>
        <Badge tone="accent">Report</Badge>
      </div>

      <Card title="Choose a statement" description="Select the member and the period to report on.">
        <div className="form-row">
          <label className="field">
            <span>Member type</span>
            <div className="input-wrap">
              <select value={type} onChange={(event) => {
                setType(event.target.value);
                setMemberId('');
                setStatement(null);
              }}>
                <option value="consumers">Consumers</option>
                <option value="producers">Producers</option>
              </select>
            </div>
          </label>
          <label className="field">
            <span>Member</span>
            <div className="input-wrap">
              <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
                <option value="">Select member</option>
                {(members ?? []).map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
            </div>
          </label>
        </div>
        <div className="form-row">
          <Field id="stmt-from" label="From" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <Field id="stmt-to" label="To" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        <Button onClick={load}>View statement</Button>
      </Card>

      <Card title="Statement" description="Milk entries increase the balance; payments reduce it.">
        <StatementView statement={statement} loading={loading}
          memberLabel={type === 'consumers' ? 'consumer' : 'producer'} showCorrect />
      </Card>
    </AppLayout>
  );
}

export function MemberStatementScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(todayIso);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.myStatement(from, to, session.token)
      .then((data) => { if (active) { setStatement(data); } })
      .catch((err) => { if (active) toast(err.message, 'error'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.token, from, to, toast]);

  return (
    <AppLayout session={session} onLogout={logout} section="My account">
      <div className="page-header">
        <div>
          <p className="eyebrow">Read-only access</p>
          <h1>My statement</h1>
          <p className="page-subtitle">Your milk activity and payments with the milkman.</p>
        </div>
        <Badge tone="success">Up to date</Badge>
      </div>

      <div className="statement-filters">
        <span className="statement-filters-label">Period</span>
        <Field id="my-from" label="From" type="date" value={from} onChange={(event) => {
          setLoading(true);
          setFrom(event.target.value);
        }} />
        <Field id="my-to" label="To" type="date" value={to} onChange={(event) => {
          setLoading(true);
          setTo(event.target.value);
        }} />
      </div>

      <Card title="Balance summary" description="Your position for the selected period.">
        {loading ? <p className="muted">Updating…</p> : <StatementSummary statement={statement} viewer="MEMBER" />}
      </Card>

      <Card title="Activity" description="Deliveries and payments in the selected period, with a running balance.">
        <StatementView statement={statement} loading={loading} showRaise viewer="MEMBER" showSummary={false} />
      </Card>
    </AppLayout>
  );
}
