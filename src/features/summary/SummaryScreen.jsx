import { useEffect, useState } from 'react';
import { MEMBER_LABELS, MEMBER_TYPE_KEYS, PAGE_SIZE } from '../../shared/constants.js';
import { NavLink, Navigate, useParams } from 'react-router-dom';

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { currentMonth, formatMoney, formatMonth, formatQuantity, monthsBetween } from '../../shared/format.js';
import { AppLayout, Card, Kpi, KpiGroup, PageHeader, SkeletonRows } from '../../shared/ui.jsx';
import { Pagination } from '../../shared/Pagination.jsx';

const LIFETIME = 'LIFETIME';

const TYPES = {
  producers: { label: MEMBER_LABELS.producers, subtitle: 'Milk supplied by your producers.' },
  consumers: { label: MEMBER_LABELS.consumers, subtitle: 'Milk delivered to your consumers.' },
};

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'quantity', label: 'Milk quantity' },
  { key: 'amount', label: 'Total amount' },
  { key: 'paid', label: 'Amount paid' },
  { key: 'payable', label: 'Amount payable' },
];




function SortableHead({ column, label, sort, onSort }) {
  const active = sort.column === column;
  const nextOrder = active && sort.order === 'asc' ? 'desc' : 'asc';
  return (
    <th className="sortable" onClick={() => onSort({ ...sort, column, order: nextOrder, page: 0 })}>
      {label}
      {active && (sort.order === 'asc' ? ' ↑' : ' ↓')}
    </th>
  );
}

function MembersTable({ title, data, totals, loading, sort, onSort, onPage, search, onSearch }) {
  const rows = data?.content ?? [];
  return (
    <Card title={title}>
      <div className="list-toolbar">
        <div className="search-wrap">
          <input value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={`Search ${title.toLowerCase()} by name`} aria-label={`Search ${title}`} />
        </div>
        <span className="muted">{data ? `${data.totalElements} members` : ''}</span>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <SortableHead key={column.key} column={column.key} label={column.label} sort={sort} onSort={onSort} />
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <SkeletonRows rows={3} />}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={COLUMNS.length} className="empty-state">No members found</td></tr>
            )}
            {rows.map((member) => (
              <tr key={member.memberId}>
                <td>{member.name}</td>
                <td>{formatQuantity(Number(member.quantityLitres) * 1000)}</td>
                <td>{formatMoney(Number(member.totalAmount))}</td>
                <td>{formatMoney(Number(member.amountPaid))}</td>
                <td>{formatMoney(Number(member.amountPayable))}</td>
              </tr>
            ))}
            {!loading && rows.length > 0 && totals && (
              <tr className="total-row">
                <td>Total</td>
                <td>{formatQuantity(Number(totals.quantityLitres) * 1000)}</td>
                <td>{formatMoney(Number(totals.totalAmount))}</td>
                <td>{formatMoney(Number(totals.amountPaid))}</td>
                <td>{formatMoney(Number(totals.amountPayable))}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={data?.page ?? 0} totalPages={data?.totalPages ?? 0}
        totalElements={data?.totalElements ?? 0} size={data?.size ?? 15} onChange={onPage} />
    </Card>
  );
}

export function SummaryRoute() {
  const { type } = useParams();
  return <SummaryScreen key={type ?? 'producers'} />;
}

export function SummaryScreen() {
  const { type } = useParams();
  const { session, logout } = useAuth();
  const toast = useToast();
  const config = TYPES[type];
  const [data, setData] = useState(null);
  const [totals, setTotals] = useState(null);
  const [tableState, setTableState] = useState({ page: 0, column: 'name', order: 'asc', search: '' });
  const [period, setPeriod] = useState(currentMonth());
  const [periodOptions, setPeriodOptions] = useState([]);

  useEffect(() => {
    let active = true;
    api.me(session.token)
      .then((profile) => {
        if (!active) return;
        const firstMonth = String(profile.firstEntryDate || (profile.createdAt ?? '')).slice(0, 7);
        setPeriodOptions([LIFETIME, ...monthsBetween(firstMonth, currentMonth())]);
      })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [session.token, toast]);

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    api.listMembersSummary(type, {
      page: tableState.page, size: PAGE_SIZE, sort: tableState.column,
      order: tableState.order, search: tableState.search, month: period,
    }, session.token)
      .then((result) => { if (active) setData(result); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    api.membersSummaryTotals(type, tableState.search, period, session.token)
      .then((result) => { if (active) setTotals(result); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [type, config, tableState, period, session.token, toast]);

  if (!config) return <Navigate to="/app/summary/producers" replace />;

  const title = period === LIFETIME ? 'Lifetime summary' : 'Monthly summary';

  return (
    <AppLayout session={session} onLogout={logout} section="Summary">
      <PageHeader
        eyebrow={`Summary / ${config.label}`}
        title={title}
        subtitle={`${config.subtitle} ${period === LIFETIME ? 'All-time' : 'Selected month'} statistics.`}
        action={(
          <label className="field field--inline">
            <span>Period</span>
            <div className="input-wrap">
              <select value={period}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setTableState((state) => ({ ...state, page: 0 }));
                }}
                aria-label="Select summary period">
                {(periodOptions.length ? periodOptions : [LIFETIME, period]).map((value) => (
                  <option key={value} value={value}>{value === LIFETIME ? 'Lifetime' : formatMonth(value)}</option>
                ))}
              </select>
            </div>
          </label>
        )} />

      <div className="tabs" role="tablist">
        {MEMBER_TYPE_KEYS.map((key) => [key, TYPES[key]]).map(([key, item]) => (
          <NavLink key={key} to={`/app/summary/${key}`}
            className={({ isActive }) => (isActive ? 'active' : '')}>
            {item.label}
          </NavLink>
        ))}
      </div>

      <KpiGroup>
        <Kpi label={`Total ${config.label.toLowerCase()}`} value={data?.totalElements ?? 0} tone="accent" />
        <Kpi label="Total milk quantity"
          value={totals ? formatQuantity(Number(totals.quantityLitres) * 1000) : '—'} />
        <Kpi label="With outstanding balance" value={totals?.membersWithBalance ?? '—'} tone="accent" />
        <Kpi label="Fully settled" value={totals?.settledMembers ?? '—'} />
      </KpiGroup>

      <MembersTable
        title={config.label}
        data={data}
        totals={totals}
        loading={data === null}
        sort={tableState}
        onSort={setTableState}
        onPage={(page) => setTableState((state) => ({ ...state, page }))}
        search={tableState.search}
        onSearch={(keyword) => setTableState((state) => ({ ...state, search: keyword, page: 0 }))} />
    </AppLayout>
  );
}
