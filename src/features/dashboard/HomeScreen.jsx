import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { formatMoney, formatQuantity } from '../../shared/format.js';
import {
  ChartIcon,
  FileTextIcon,
  InboxIcon,
  PlusIcon,
  RefreshIcon,
  TagIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
} from '../../shared/Icons.jsx';
import { AppLayout, Badge, Button, Card } from '../../shared/ui.jsx';

const milkmanModules = [
  { slug: 'deliveries', icon: TruckIcon, title: 'Deliveries', description: 'Record daily milk delivered to consumers.', available: true },
  { slug: 'collections', icon: InboxIcon, title: 'Collections', description: 'Record milk collected from producers.', available: true },
  { slug: 'members', icon: UsersIcon, title: 'Members', description: 'Producers, consumers, balances and history.', available: true },
  { slug: 'rates', icon: TagIcon, title: 'Rates', description: 'Purchase, sale and exchange rates.', available: true },
  { slug: 'payments', icon: WalletIcon, title: 'Payments', description: 'Payments made and received.', available: true },
  { slug: 'reports', icon: ChartIcon, title: 'Reports', description: 'Statements, totals and day-by-day history.', available: true },
  { slug: 'corrections', icon: RefreshIcon, title: 'Corrections', description: 'Propose fixes to entries; members approve them.', available: true },
];

const memberModules = [
  { slug: 'statement', icon: FileTextIcon, title: 'My statement', description: 'Your full history and current balance.', available: true },
  { slug: 'my-corrections', icon: RefreshIcon, title: 'Corrections', description: 'Review proposed changes to your entries.', available: true },
];

const allModules = [...milkmanModules, ...memberModules];
const TODAY_DATE = new Date();

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={`kpi ${tone ? `kpi--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function MonthlyMilkChart({ rows }) {
  const visibleRows = (rows ?? []).filter((row) => Number(row.litres) > 0);
  if (!visibleRows.length) {
    return <div className="empty-state"><h4>No milk recorded this month</h4><p className="muted">Add a delivery or collection to see the monthly chart.</p></div>;
  }
  const max = Math.max(...visibleRows.map((row) => Number(row.litres)), 1);
  return (
    <div className="milk-chart">
      <div className="chart-bars">
        {visibleRows.map((row) => (
            <div className="chart-group" key={row.date} style={{ height: '180px' }}>
              <div className="bar-slot">
                <div
                  className="bar bar--daily"
                  style={{ height: `${(Number(row.litres) / max) * 100}%` }}
                  title={`${row.date}: ${formatQuantity(Number(row.litres) * 1000)}`}
                />
              </div>
              <span className="chart-label" title={row.date}>
                {row.date.slice(8, 10)}
              </span>
            </div>
          ))}
      </div>
      <p className="chart-axis">Scale 0 – {max.toFixed(1)} L</p>
      <p className="chart-caption">Daily milk quantity of this month</p>
    </div>
   );
}

function dailyAvgPrice(data) {
  const litres = num(data.todayQtyMl) / 1000;
  return litres > 0 ? num(data.todayAmount) / litres : 0;
}

function num(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function DailyMilkTypeChart({ rows }) {
  const visibleRows = (rows ?? []).filter((row) =>
    Number(row.deliveredLitres) > 0 || Number(row.collectedLitres) > 0);
  if (!visibleRows.length) {
    return <div className="empty-state"><h4>No milk recorded this month</h4><p className="muted">Add a delivery or collection to see the daily chart.</p></div>;
  }
  const max = Math.max(...visibleRows.flatMap((row) =>
    [Number(row.deliveredLitres), Number(row.collectedLitres)]), 1);
  return (
    <div className="milk-chart">
      <div className="chart-legend">
        <span><i className="legend-dot legend-delivered" />Delivered</span>
        <span><i className="legend-dot legend-collected" />Collected</span>
      </div>
      <div className="chart-bars">
        {visibleRows.map((row) => (
          <div className="chart-group" key={row.date}>
            <div className="chart-pair">
              {Number(row.deliveredLitres) > 0 && (
                <div className="bar-slot">
                  <div className="bar bar--delivered"
                       style={{ height: `${(Number(row.deliveredLitres) / max) * 100}%` }}
                       title={`Delivered ${formatQuantity(Number(row.deliveredLitres) * 1000)}`} />
                </div>
              )}
              {Number(row.collectedLitres) > 0 && (
                <div className="bar-slot">
                  <div className="bar bar--collected"
                       style={{ height: `${(Number(row.collectedLitres) / max) * 100}%` }}
                       title={`Collected ${formatQuantity(Number(row.collectedLitres) * 1000)}`} />
                </div>
              )}
            </div>
            <span className="chart-label" title={row.date}>{row.date.slice(8, 10)}</span>
          </div>
        ))}
      </div>
      <p className="chart-axis">Daily litres this month · scale 0–{max.toFixed(1)} L</p>
      <p className="chart-caption">Daily litres by type this month</p>
    </div>
  );
}

function KpiGroup({ title, children, tone }) {
  return (
    <section className={`kpi-group ${tone ? `kpi-group--${tone}` : ''}`}>
      <div className="kpi-group-title">{title}</div>
      <div className="kpi-grid">{children}</div>
    </section>
  );
}

function KpiSkeletons() {
  return (
    <div className="kpi-grid">
      {Array.from({ length: 4 }, (_, index) => (
        <div className="kpi" key={index}>
          <div className="skeleton" style={{ height: 12, width: '60%' }} />
          <div className="skeleton" style={{ height: 26, width: '75%', marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export function HomeScreen() {
  const { session, logout } = useAuth();
  const toast = useToast();
  const readOnly = session.role === 'PRODUCER' || session.role === 'CONSUMER';
  const [data, setData] = useState(null);
  const roleTerm = data?.memberType === 'PRODUCER' ? 'sold' : 'received';
  const dateLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(TODAY_DATE);

  useEffect(() => {
    let active = true;
    const call = readOnly ? api.memberDashboard : api.dashboard;
    call(session.token)
      .then((result) => { if (active) { setData(result); } })
      .catch((err) => { if (active) toast(err.message, 'error'); });
    return () => { active = false; };
  }, [session.token, readOnly, toast]);

  const firstName = (session.displayName ?? 'there').split(/\s+/)[0];

  return (
    <AppLayout session={session} onLogout={logout}>
      <div className="page-header">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Good to see you, {firstName}</h1>
          <p className="page-subtitle">
            {readOnly
              ? 'Your balance and milk activity at a glance.'
              : `A clear view of today’s work and anything that needs your attention.`}
          </p>
          <span className="dashboard-date" style={{ marginTop: 12 }}>Today - {dateLabel}</span>
        </div>
      </div>

      {!data && <KpiSkeletons />}

      {data && !readOnly && (
        <>
          <KpiGroup title="Quick Actions">
            <div className="quick-actions">
              <Link className="btn btn--primary btn--md" to="/app/deliveries"><PlusIcon size={16} />Add delivery</Link>
              <Link className="btn btn--secondary btn--md" to="/app/collections"><InboxIcon size={16} />Add collection</Link>
              <Link className="btn btn--secondary btn--md" to="/app/payments"><WalletIcon size={16} />Record payment</Link>
              <Link className="btn btn--secondary btn--md" to="/app/members/monthly-summary"><UsersIcon size={16} />Members summary</Link>
              {data.pendingCorrections > 0 && (
                <Link className="btn btn--secondary btn--md" to="/app/corrections"><RefreshIcon size={16} />Review corrections ({data.pendingCorrections})</Link>
              )}
            </div>
          </KpiGroup>

          <KpiGroup title="Daily Milk Summary">
            <Kpi label="Total deliveries" value={formatQuantity(Number(data.deliveries.litres) * 1000)}
              hint={`${data.deliveries.count} deliveries recorded`} />
            <Kpi label="Total collections" value={formatQuantity(Number(data.collections.litres) * 1000)}
              hint={`${data.collections.count} collections recorded`} />
            <Kpi label="Producers without entry" value={data.producersWithoutEntry}
              hint={data.producersWithoutEntry > 0
                ? `Out of ${data.activeProducers} active producers`
                : `${data.activeProducers} active producers`}
              tone={data.producersWithoutEntry ? "warn" : ""} />
            <Kpi label="Consumers without entry" value={data.consumersWithoutEntry}
              hint={data.consumersWithoutEntry > 0
                ? `Out of ${data.activeConsumers} active consumers`
                : `${data.activeConsumers} active consumers`}
              tone={data.consumersWithoutEntry ? "warn" : ""} />
          </KpiGroup>

          <KpiGroup title="Daily Money Movements">
            <Kpi label="Payable to producers" value={formatMoney(num(data.collections.amount))}
              hint={`${num(data.producersWithCollectionToday)} ${num(data.producersWithCollectionToday) > 1 ? "producers" : "producer"} today`} />
            <Kpi label="Receivable from consumers" value={formatMoney(num(data.deliveries.amount))}
              hint={`${num(data.consumersWithDeliveryToday)} ${num(data.consumersWithDeliveryToday) > 1 ? "consumers" : "consumer"} today`} />
          </KpiGroup>

          <KpiGroup title="Monthly Milk Summary">
            <Kpi label="Total deliveries" value={formatQuantity(num(data.monthly.deliveryLitres) * 1000)} tone="success"
              hint={`${data.monthly.deliveryCount} deliveries`} />
            <Kpi label="Total collections" value={formatQuantity(num(data.monthly.collectionLitres) * 1000)} tone="success"
              hint={`${data.monthly.collectionCount} collections`} />
          </KpiGroup>

          <KpiGroup title="Monthly Money Movements">
            <Kpi label="Total Payable to producers" value={formatMoney(num(data.monthly.payable))} tone="success"
              hint={`${num(data.producersWithCollectionThisMonth)} ${num(data.producersWithCollectionThisMonth) > 1 ? "producers" : "producer"} this month`} />
            <Kpi label="Total Receivable from consumers" value={formatMoney(num(data.monthly.receivable))} tone="success"
              hint={`${num(data.consumersWithDeliveryThisMonth)} ${num(data.consumersWithDeliveryThisMonth) > 1 ? "consumers" : "consumer"} this month`} />
            <Kpi label="Balance payable to producers" value={formatMoney(num(data.payable))} tone="accent"
              hint="Current amount owed to producers" />
            <Kpi label="Balance receivable from consumers" value={formatMoney(num(data.receivable))} tone="accent"
              hint="Current amount consumers owe you" />
          </KpiGroup>
          
          <KpiGroup title="Milk Quantity Chart">
            <DailyMilkTypeChart rows={data.dailyChart} />
          </KpiGroup>
        </>
      )}

      {data && readOnly && (
        <>
          <KpiGroup title="Quick Actions">
            <div className="quick-actions">
              <Link className="btn btn--secondary btn--md" to="/app/statement"><InboxIcon size={16} />View statements</Link>
              {data.pendingCorrections > 0 && (
                <Link className="btn btn--secondary--warn btn--md" to="/app/my-corrections"><RefreshIcon size={16} />Review corrections ({data.pendingCorrections})</Link>
              )}
            </div>
          </KpiGroup>

          <KpiGroup title="Today">
            <Kpi label={`Milk ${roleTerm} today`} value={formatQuantity(num(data.todayQtyMl))}
              hint="Total milk today" />
            <Kpi label="Price today" value={formatMoney(num(data.todayAmount))} hint="Total price today" tone="accent" />
            <Kpi label="Avg price/litre today" value={formatMoney(dailyAvgPrice(data))}
              hint="Average price per litre today" />
          </KpiGroup>
          
          <KpiGroup title="This month">
            <Kpi label={`Milk ${roleTerm} this month`} value={formatQuantity(num(data.thisMonthLitres) * 1000)}
              hint={`Worth ${formatMoney(num(data.thisMonthAmount))}`} />
            <Kpi label="Monthly price" value={formatMoney(num(data.thisMonthAmount))} hint="Total price this month"  tone="accent"/>
            <Kpi label="Paid this month" value={formatMoney(num(data.paymentsThisMonth))}
              hint={data.memberType === 'PRODUCER' ? 'Payments received from the milkman' : 'Payments made to the milkman'} />
            <Kpi label="Remaining this month" value={formatMoney(num(data.monthRemaining))}
              hint={data.memberType === 'PRODUCER' ? 'Amount receivable this month' : 'Amount to pay this month'}  tone="accent"/>
          </KpiGroup>

          <KpiGroup title="Lifetime">
            <Kpi label={`Total milk ${roleTerm}`} value={formatQuantity(num(data.lifetimeQtyMl))}
              hint={`Total price: ${formatMoney(num(data.lifetimeAmount))}`}  tone="success" />
            <Kpi label="Total price" value={formatMoney(num(data.lifetimeAmount))} hint="All-time price" tone="success" />
            <Kpi label="Total paid" value={formatMoney(num(data.lifetimePaid))} hint="All-time payments"  tone="success" />
            <Kpi label="Lifetime remaining" value={formatMoney(num(data.lifetimeRemaining))}
              hint={data.memberType === 'PRODUCER' ? 'Amount still receivable' : 'Amount still to pay'} tone="success" />
          </KpiGroup>

          <KpiGroup title="Milk Quantity Chart">
            <MonthlyMilkChart rows={data.dailySeries} />
          </KpiGroup>
          
        </>
      )}

    </AppLayout>
  );
}

export function ModulePlaceholder() {
  const { session, logout } = useAuth();
  const { module: slug } = useParams();
  const found = allModules.find((item) => item.slug === slug);
  const Icon = found?.icon ?? FileTextIcon;

  return (
    <AppLayout session={session} onLogout={logout} section={found?.title ?? 'Module'}>
      <div className="page-header">
        <div>
          <p className="eyebrow">Module</p>
          <h1>{found?.title ?? 'Unknown module'}</h1>
          <p className="page-subtitle">{found?.description ?? 'This module does not exist.'}</p>
        </div>
        <Badge tone="neutral">Planned</Badge>
      </div>
      <Card className="placeholder-card">
        <span className="module-icon"><Icon size={24} /></span>
        <h2>This module is coming soon</h2>
        <p className="muted">We're building this area now. Check back after the next release.</p>
        <Button variant="secondary" onClick={() => window.history.back()}>Go back</Button>
      </Card>
    </AppLayout>
  );
}
