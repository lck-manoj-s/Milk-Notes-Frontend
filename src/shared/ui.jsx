import { useEffect, useState } from 'react';
import { PASSWORD_RULES } from './validation.js';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ChartIcon,
  CheckIcon,
  CheckCircleIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  InboxIcon,
  InfoIcon,
  KeyRoundIcon,
  LogoutIcon,
  MenuIcon,
  MilkIcon,
  RefreshIcon,
  SpinnerIcon,
  TagIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
} from './Icons.jsx';

export function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <span className="brand-mark"><MilkIcon size={compact ? 18 : 24} /></span>
      <span className="brand-word">Milk<span>Notes</span></span>
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`.trim()}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <SpinnerIcon size={16} /> : Icon ? <Icon size={16} /> : null}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Field({ label, hint, error, id, trailing, className = '', ...props }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className={`input-wrap ${error ? 'input-wrap--error' : ''} ${trailing ? 'input-wrap--trailing' : ''}`.trim()}>
        <input id={id} {...props} />
        {trailing && <span className="input-trailing">{trailing}</span>}
      </div>
      {error ? (
        <span className="field-error"><AlertCircleIcon size={13} />{error}</span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function PasswordField({ label, id, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      label={label}
      id={id}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className="icon-button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
        </button>
      }
      {...props}
    />
  );
}

export function Alert({ tone = 'error', title, children }) {
  const Icon = tone === 'success' ? CheckCircleIcon : tone === 'info' ? InfoIcon : AlertCircleIcon;
  return (
    <div className={`alert alert--${tone}`} role="alert">
      <Icon size={18} />
      <div>
        {title && <strong className="alert-title">{title}</strong>}
        {children && <div className="alert-body">{children}</div>}
      </div>
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Card({ title, description, action, children, className = '' }) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || action) && (
        <div className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {description && <p className="muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="card-body">{children}</div>
    </section>
  );
}

export function Drawer({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="drawer-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-footer">{footer}</div>}
      </aside>
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action, backTo, backLabel }) {
  const navigate = useNavigate();
  return (
    <div className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
        {backTo && (
          <button type="button" className="back-link" onClick={() => navigate(backTo)}>
            <ArrowLeftIcon size={14} />{backLabel ?? 'Back to section'}
          </button>
        )}
      </div>
      {action}
    </div>
  );
}

export function CopyButton({ value, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <Button variant="secondary" size="sm" icon={copied ? CheckIcon : CopyIcon} onClick={copy} disabled={!value}>
      {copied ? 'Copied' : label}
    </Button>
  );
}

const BREADCRUMB_LABELS = {
  app: 'Workspace', admin: 'Administration', members: 'Members', summary: 'Summary',
  producers: 'Producers', consumers: 'Consumers', deliveries: 'Deliveries',
  collections: 'Collections', rates: 'Rates', payments: 'Payments',
  reports: 'Reports', records: 'Records', corrections: 'Corrections', 'my-corrections': 'Corrections',
  statement: 'My statement', milkmen: 'Milkmen', new: 'Create milkman',
  'monthly-summary': 'Summary',
  'setup-code': 'Regenerate code', 'password-reset': 'Reset password',
  settings: 'Settings', admins: 'Admins',
};

function breadcrumbsFor(path) {
  const segments = path.split('/').filter(Boolean);
  return segments.map((segment, index) => {
    if (segment === 'new') return segments[index - 1] === 'milkmen' ? 'Create milkman' : 'New';
    return BREADCRUMB_LABELS[segment] ?? segment;
  });
}

const WORKSPACE_NAV = [
  { group: 'Overview', items: [{ to: '/app', label: 'Overview', icon: ChartIcon }] },
  { group: 'Daily operations', items: [
    { to: '/app/deliveries', label: 'Deliveries', icon: TruckIcon },
    { to: '/app/collections', label: 'Collections', icon: InboxIcon },
  ] },
  { group: 'People', items: [{ to: '/app/members/producers', label: 'Members', icon: UsersIcon }] },
  { group: 'Finance', items: [
    { to: '/app/rates', label: 'Rates', icon: TagIcon },
    { to: '/app/payments', label: 'Payments', icon: WalletIcon },
  ] },
  { group: 'Reports', items: [
    { to: '/app/summary/producers', label: 'Summary', icon: ChartIcon },
    { to: '/app/reports', label: 'Statements', icon: FileTextIcon },
  ] },
  { group: 'Review', items: [{ to: '/app/corrections', label: 'Corrections', icon: RefreshIcon }] },
];

const MEMBER_NAV = [
  { group: 'My account', items: [
    { to: '/app', label: 'Overview', icon: ChartIcon },
    { to: '/app/statement', label: 'My statement', icon: FileTextIcon },
    { to: '/app/my-corrections', label: 'Corrections', icon: RefreshIcon },
  ] },
];

function Navigation({ session, onNavigate }) {
  const groups = session.role === 'MILKMAN' ? WORKSPACE_NAV : MEMBER_NAV;
  return (
    <nav className="sidebar-nav" aria-label="Main navigation">
      {groups.map((group) => (
        <div className="sidebar-group" key={group.group}>
          <div className="sidebar-label">{group.group}</div>
          {group.items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/app'} onClick={onNavigate}
              className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function AppLayout({ session, onLogout, sidebar, backTo, backLabel, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const crumbs = breadcrumbsFor(location.pathname);
  // Desktop keeps the sidebar open; on mobile it starts closed and opens via the menu button.
  const [navOpen, setNavOpen] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia('(max-width: 960px)').matches);
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = (session.displayName ?? 'User')
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="icon-button mobile-nav-toggle" aria-label="Toggle navigation"
            aria-expanded={navOpen} onClick={() => setNavOpen((open) => !open)}>
            <MenuIcon size={19} />
          </button>
          <Brand compact />
          <span className="topbar-role">{session.role === 'MILKMAN' ? 'Workspace' : 'My account'}</span>
          {backTo && !sidebar && (
            <button type="button" className="back-link topbar-back" onClick={() => navigate(backTo)}>
              <ArrowLeftIcon size={14} />{backLabel ?? 'Back'}
            </button>
          )}
        </div>
        <div className="topbar-right">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`}>
                {index > 0 && <span className="breadcrumb-divider">/</span>}
                {crumb}
              </span>
            ))}
          </nav>
          <div className="account-menu">
            <button type="button" className="user-chip" aria-label="Account menu"
              aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <span className="avatar">{initials}</span>
              <span className="user-text">
                <strong>{session.displayName}</strong>
                <small>{session.role}</small>
              </span>
            </button>
            {menuOpen && (
              <div className="account-dropdown">
                <button type="button" onClick={() => navigate('/settings')}>
                  <KeyRoundIcon size={16} />Change password
                </button>
                <button type="button" onClick={onLogout}>
                  <LogoutIcon size={16} />Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="app-body">
        {navOpen && <div className="sidebar-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        <aside className={`sidebar ${navOpen ? 'sidebar--open' : ''}`}>
          {sidebar ?? <Navigation session={session} onNavigate={() => setNavOpen(false)} />}
        </aside>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export function Modal({ open, title, description, onClose, children }) {
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {description && <p className="muted">{description}</p>}
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', tone = 'primary', onConfirm, onClose, busy }) {
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {description && <p className="muted">{description}</p>}
        <div className="dialog-footer">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function FormSection({ title, children, hint }) {
  return (
    <div className="form-section">
      <div className="form-section-title">{title}</div>
      {hint && <p className="field-hint">{hint}</p>}
      {children}
    </div>
  );
}

export function Kpi({ label, value, hint, tone }) {
  return (
    <div className={`kpi ${tone ? `kpi--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function KpiGroup({ title, children, tone }) {
  return (
    <section className={`kpi-group ${tone ? `kpi-group--${tone}` : ''}`}>
      {title && <div className="kpi-group-title">{title}</div>}
      <div className="kpi-grid">{children}</div>
    </section>
  );
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="skeleton-table" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => <div className="skeleton skeleton-row" key={index} />)}
    </div>
  );
}

export function PasswordRules({ value = '' }) {
  const met = PASSWORD_RULES.filter((rule) => rule.test(value)).length;
  const strength = met <= 2 ? 'weak' : met <= 4 ? 'fair' : 'strong';
  const label = strength === 'weak' ? 'Weak' : strength === 'fair' ? 'Fair' : 'Strong';

  return (
    <div className="password-rules">
      <div className="strength-head">
        <span>Password strength</span>
        <strong className={`strength-${strength}`}>{label}</strong>
      </div>
      <div className="strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={`${strength} ${met >= step ? 'filled' : ''}`} />
        ))}
      </div>
      <ul>
        {PASSWORD_RULES.map((rule) => (
          <li key={rule.id} className={rule.test(value) ? 'met' : ''}>
            <CheckIcon size={13} />
            {rule.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
