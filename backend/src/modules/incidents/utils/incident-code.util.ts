const CODE_PREFIX = 'INC';
const CODE_PAD_LENGTH = 4;

/**
 * Formatea un número secuencial al código legible de incidencia.
 * Ej: 42 -> "INC-0042"
 */
export function formatIncidentCode(sequence: number): string {
  return `${CODE_PREFIX}-${String(sequence).padStart(CODE_PAD_LENGTH, '0')}`;
}

/**
 * Normaliza entradas de texto o transcripciones de voz hacia el formato oficial `INC-XXXX`.
 * Ejemplos aceptados:
 *  - "INC-0042"      -> "INC-0042"
 *  - "inc 42"        -> "INC-0042"
 *  - "INC42"         -> "INC-0042"
 *  - "#42"           -> "INC-0042"
 *  - "incidencia 42" -> "INC-0042"
 *  - "42"            -> "INC-0042"
 *  - "0042"          -> "INC-0042"
 * Si no coincide con ningún formato de código de incidencia, devuelve null.
 */
export function normalizeIncidentCode(rawInput: string): string | null {
  const cleaned = rawInput.trim().toUpperCase();
  if (!cleaned) {
    return null;
  }

  const match = cleaned.match(
    /^(?:(?:INCIDENCIA|INC|N[°º]?|#)\s*[\s\-_#:]*)?(\d+)$/,
  );
  if (!match) {
    return null;
  }

  const numericValue = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(numericValue) || numericValue <= 0) {
    return null;
  }

  return formatIncidentCode(numericValue);
}
