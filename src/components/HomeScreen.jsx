const milkmanModules = [
  { icon: '🥛', title: 'Deliveries', description: 'Record milk delivered to consumers each day.' },
  { icon: '📥', title: 'Collections', description: 'Record milk collected from producers each day.' },
  { icon: '👥', title: 'Members', description: 'Manage producers and consumers, balances and history.' },
  { icon: '🏷️', title: 'Rates', description: 'Set purchase, sale and exchange rates per milk type.' },
  { icon: '💰', title: 'Payments', description: 'Record payments made and received.' },
  { icon: '📊', title: 'Reports', description: 'Statements, totals and day-by-day history.' },
];

const readOnlyModules = [
  { icon: '📋', title: 'My statement', description: 'View your full transaction history and balance.' },
  { icon: '📈', title: 'Monthly totals', description: 'See how much milk was supplied or delivered.' },
];

export function HomeScreen({ session, onLogout }) {
  const readOnly = session.role === 'PRODUCER' || session.role === 'CONSUMER';
  const modules = readOnly ? readOnlyModules : milkmanModules;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <strong>Milk Notes</strong>
          <span className="header-subtitle">{readOnly ? 'Read-only access' : 'Dashboard'}</span>
        </div>
        <div className="header-user">
          <span className="role-pill">{session.role}</span>
          <span>{session.displayName}</span>
          <button className="secondary" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main className="app-main">
        <div className="welcome">
          <div>
            <h2>Welcome, {session.displayName}</h2>
            <p className="muted">
              You are signed in as <strong>{session.role}</strong>. Your session token is active.
            </p>
          </div>
          <div className="session-card">
            <span className="muted">JWT (first 32 characters)</span>
            <code>{String(session.token).slice(0, 32)}…</code>
          </div>
        </div>

        <div className="module-grid">
          {modules.map((module) => (
            <section className="card module-card" key={module.title}>
              <div className="module-icon">{module.icon}</div>
              <h3>{module.title}</h3>
              <p className="muted">{module.description}</p>
              <span className="soon-pill">Coming soon</span>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
