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

export function todayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
}
