export function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
    .format(Number(value ?? 0));
}

export function formatQuantity(ml) {
  const amount = Number(ml ?? 0);
  if (amount >= 1000) return `${(amount / 1000).toFixed(2).replace(/\.00$/, '')} L`;
  return `${amount} ml`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

/** Calendar date in the browser's local timezone. */
export function localIso(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

export function todayIso() {
  return localIso();
}

/** Date-input value. Rates forms historically use the UTC variant. */
export function toDateInput(value, { utc = true } = {}) {
  const date = value ? new Date(value) : new Date();
  return utc ? date.toISOString().slice(0, 10) : localIso(date);
}

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function monthStart() {
  return `${currentMonth()}-01`;
}

export function monthsBetween(first, last) {
  const options = [];
  if (!first) return options;
  let cursor = new Date(`${first}-01T00:00:00`);
  const end = new Date(`${last}-01T00:00:00`);
  while (cursor <= end && options.length < 240) {
    options.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return options.reverse();
}

export function formatMonth(value) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));
}
