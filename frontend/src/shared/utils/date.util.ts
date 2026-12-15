const shortDateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
});

function parseValidDate(isoDate?: string): Date | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatShortDate(isoDate?: string): string {
  const date = parseValidDate(isoDate);
  return date ? shortDateFormatter.format(date) : '-';
}

export function formatDateTime(isoDate?: string): string {
  const date = parseValidDate(isoDate);
  return date ? dateTimeFormatter.format(date) : '-';
}

export function formatTime(isoDate?: string): string {
  const date = parseValidDate(isoDate);
  return date ? timeFormatter.format(date) : '-';
}
