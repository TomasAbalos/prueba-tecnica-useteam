export function parseCorsOrigins(rawOrigin?: string): string[] {
  const source = rawOrigin?.trim() || 'http://localhost:5173';
  const origins = source
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? origins : ['http://localhost:5173'];
}
