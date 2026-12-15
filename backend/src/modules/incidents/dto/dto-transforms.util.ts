/**
 * Transformadores reutilizables para DTOs de NestJS (`class-transformer`).
 * Garantizan que cadenas con solo espacios sean rechazadas por `@IsNotEmpty()`
 * con HTTP 400 (en lugar de fallar tarde en Mongoose con HTTP 500).
 */

export const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export const trimClearableString = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return value;
  return typeof value === 'string' ? value.trim() : value;
};

export const normalizeEnumLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export const normalizeStatusSlug = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value.trim().toLowerCase().replace(/\s+/g, '_')
    : value;
