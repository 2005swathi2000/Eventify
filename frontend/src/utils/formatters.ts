export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDate(isoString: string): string {
  const dt = new Date(isoString);
  return dt.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toLocalDateTimeInputValue(isoString: string): string {
  const dt = new Date(isoString);
  const offsetMs = dt.getTimezoneOffset() * 60_000;
  return new Date(dt.getTime() - offsetMs).toISOString().slice(0, 16);
}
