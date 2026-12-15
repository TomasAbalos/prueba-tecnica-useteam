import {
  formatIncidentCode,
  normalizeIncidentCode,
} from './incident-code.util';

describe('incident-code.util', () => {
  describe('formatIncidentCode', () => {
    it('should pad sequence numbers to 4 digits', () => {
      expect(formatIncidentCode(1)).toBe('INC-0001');
      expect(formatIncidentCode(42)).toBe('INC-0042');
      expect(formatIncidentCode(9999)).toBe('INC-9999');
      expect(formatIncidentCode(12345)).toBe('INC-12345');
    });
  });

  describe('normalizeIncidentCode', () => {
    it('should normalize standard and voice-transcribed variants', () => {
      expect(normalizeIncidentCode('INC-0042')).toBe('INC-0042');
      expect(normalizeIncidentCode('inc-42')).toBe('INC-0042');
      expect(normalizeIncidentCode('inc 42')).toBe('INC-0042');
      expect(normalizeIncidentCode('INC - 42')).toBe('INC-0042');
      expect(normalizeIncidentCode('INC_0007')).toBe('INC-0007');
      expect(normalizeIncidentCode('INC42')).toBe('INC-0042');
      expect(normalizeIncidentCode('#42')).toBe('INC-0042');
      expect(normalizeIncidentCode('incidencia 42')).toBe('INC-0042');
      expect(normalizeIncidentCode('N° 7')).toBe('INC-0007');
      expect(normalizeIncidentCode('42')).toBe('INC-0042');
      expect(normalizeIncidentCode('  0001  ')).toBe('INC-0001');
    });

    it('should return null for invalid values', () => {
      expect(normalizeIncidentCode('')).toBeNull();
      expect(normalizeIncidentCode('   ')).toBeNull();
      expect(normalizeIncidentCode('0')).toBeNull();
      expect(normalizeIncidentCode('INC-0000')).toBeNull();
      expect(normalizeIncidentCode('999999999999999999999')).toBeNull();
      expect(normalizeIncidentCode('507f1f77bcf86cd799439011')).toBeNull();
      expect(normalizeIncidentCode('random-text')).toBeNull();
    });
  });
});
