import { useEffect, useState } from 'react';

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatMoney, formatQuantity } from '../../shared/format.js';
import { AppLayout, Card, PageHeader, SkeletonRows } from '../../shared/ui.jsx';
import { Pagination } from '../../shared/Pagination.jsx';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'quantity', label: 'Milk quantity' },
  { key: 'amount', label: 'Total amount' },
  { key: 'paid', label: 'Amount paid' },
  { key: 'payable', label: 'Amount payable' },
];

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={`kpi ${tone ? `kpi--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function KpiGroup({ title, children }) {
  return (
    <section className="kpi-group">
      <div className="kpi-group-title">{title}</div>
      <div className="kpi-grid">{children}</div>
    </section>
  );
}

function SortableHead({ column, label, sort, onSort }) {
  const active = sort.column === column;
  const nextOrder = active && sort.order === 'asc' ? 'desc' : 'asc';
  return (
    <th className="sortable" onClick={() => onSort({ ...sort, column, order: nextOrder })}>
      {label}
      {active && (sort.order === 'asc' ? ' ↑' : ' ↓')}
    </th>
  );
}

function MembersTable({ title, data, totals, loading, sort, onSort, onPage, search, onSearch, cardClassName }) {
  const rows = data?.content ?? [];
  return (
    <Card title={title} className={cardClassName}>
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
              <tr className={cardClassName == "members-card--success" ? "total-row-producer" : "total-row"}>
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
      <Pagination
        page={data?.page ?? 0} totalPages={data?.totalPages ?? 0}
        totalElements={data?.totalElements ?? 0} size={data?.size ?? 20} onChange={onPage} />
    </Card>
  );
}

export function MembersSummaryScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const [producersData, setProducersData] = useState(null);
  const [producersTotals, setProducersTotals] = useState(null);
  const [consumersData, setConsumersData] = useState(null);
  const [consumersTotals, setConsumersTotals] = useState(null);
  const [producersState, setProducersState] = useState({ page: 0, column: 'name', order: 'asc', search: '' });
  const [consumersState, setConsumersState] = useState({ page: 0, column: 'name', order: 'asc', search: '' });

  useEffect(() => {
    let active = true;
    api.listMembersSummary('producers', {
      page: producersState.page, size: 20, sort: producersState.column,
      order: producersState.order, search: producersState.search,
    }, session.token)
      .then((data) => { if (active) setProducersData(data); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    api.membersSummaryTotals('producers', producersState.search, session.token)
      .then((data) => { if (active) setProducersTotals(data); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [session.token, producersState, toast]);

  useEffect(() => {
    let active = true;
    api.listMembersSummary('consumers', {
      page: consumersState.page, size: 20, sort: consumersState.column,
      order: consumersState.order, search: consumersState.search,
    }, session.token)
      .then((data) => { if (active) setConsumersData(data); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    api.membersSummaryTotals('consumers', consumersState.search, session.token)
      .then((data) => { if (active) setConsumersTotals(data); })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [session.token, consumersState, toast]);

  const totalProducers = producersData?.totalElements ?? 0;
  const totalConsumers = consumersData?.totalElements ?? 0;

  return (
    <AppLayout session={session} onLogout={logout} section="Workspace">
      <PageHeader
        eyebrow="Members / Monthly summary"
        title="Monthly summary"
        subtitle="All producers and consumers monthly summary in a single page." />

      <KpiGroup title="Monthly summary">
        <Kpi label="Total members" value={totalProducers + totalConsumers} />
        <Kpi label="Total producers" value={totalProducers} tone="success" />
        <Kpi label="Total consumers" value={totalConsumers} tone="accent" />
      </KpiGroup>

      <MembersTable title="Producers" cardClassName="members-card--success" data={producersData} totals={producersTotals} loading={producersData === null}
        sort={producersState} onSort={(next) => setProducersState(next)}
        onPage={(page) => setProducersState((s) => ({ ...s, page }))}
        search={producersState.search}
        onSearch={(keyword) => setProducersState((s) => ({ ...s, search: keyword, page: 0 }))} />

      <MembersTable title="Consumers" cardClassName="members-card--accent" data={consumersData} totals={consumersTotals} loading={consumersData === null}
        sort={consumersState} onSort={(next) => setConsumersState(next)}
        onPage={(page) => setConsumersState((s) => ({ ...s, page }))}
        search={consumersState.search}
        onSearch={(keyword) => setConsumersState((s) => ({ ...s, search: keyword, page: 0 }))} />
    </AppLayout>
  );
}
