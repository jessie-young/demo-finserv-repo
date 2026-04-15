import {
  formatCurrency,
  parseCurrencyInput,
  isSupportedCurrency,
  getMinorUnitMultiplier,
  SUPPORTED_CURRENCIES,
} from '../currency';

describe('formatCurrency', () => {
  it('should format USD with en-US locale by default', () => {
    const result = formatCurrency(1234.56, 'USD');
    expect(result).toBe('$1,234.56');
  });

  it('should format EUR with de-DE locale by default', () => {
    const result = formatCurrency(1234.56, 'EUR');
    // de-DE locale uses period as thousands separator and comma as decimal
    expect(result).toContain('€');
    expect(result).toContain('1.234,56');
  });

  it('should format GBP with en-GB locale by default', () => {
    const result = formatCurrency(1234.56, 'GBP');
    expect(result).toBe('£1,234.56');
  });

  it('should format JPY with ja-JP locale by default (no decimal places)', () => {
    const result = formatCurrency(1234, 'JPY');
    expect(result).toContain('￥');
    expect(result).toContain('1,234');
    // JPY should not have decimal places
    expect(result).not.toContain('.');
  });

  it('should format CAD with en-CA locale by default', () => {
    const result = formatCurrency(1234.56, 'CAD');
    expect(result).toContain('$');
    expect(result).toContain('1,234.56');
  });

  it('should format AUD with en-AU locale by default', () => {
    const result = formatCurrency(1234.56, 'AUD');
    expect(result).toContain('$');
    expect(result).toContain('1,234.56');
  });

  it('should use a custom locale when provided', () => {
    // Format EUR with en-US locale instead of default de-DE
    const result = formatCurrency(1234.56, 'EUR', 'en-US');
    expect(result).toBe('€1,234.56');
  });

  it('should fall back to en-US for unknown currencies', () => {
    const result = formatCurrency(1234.56, 'CHF');
    // Should still format properly using en-US as fallback
    expect(result).toContain('CHF');
    expect(result).toContain('1,234.56');
  });

  it('should handle zero amounts', () => {
    const result = formatCurrency(0, 'USD');
    expect(result).toBe('$0.00');
  });

  it('should handle negative amounts', () => {
    const result = formatCurrency(-500.5, 'USD');
    expect(result).toContain('500.50');
  });

  it('should not format EUR as USD (regression test for #1)', () => {
    const result = formatCurrency(1234.56, 'EUR');
    // Must NOT show a dollar sign — this was the original bug
    expect(result).not.toContain('$');
    expect(result).toContain('€');
  });

  it('should not format GBP as USD (regression test for #1)', () => {
    const result = formatCurrency(1234.56, 'GBP');
    expect(result).not.toContain('$');
    expect(result).toContain('£');
  });

  it('should not format JPY as USD (regression test for #1)', () => {
    const result = formatCurrency(1234, 'JPY');
    expect(result).not.toContain('$');
    expect(result).toContain('￥');
  });
});

describe('parseCurrencyInput', () => {
  it('should parse a clean number string', () => {
    expect(parseCurrencyInput('1234.56')).toBe(1234.56);
  });

  it('should strip currency symbols', () => {
    expect(parseCurrencyInput('$1,234.56')).toBe(1234.56);
  });

  it('should strip euro symbol and formatting', () => {
    expect(parseCurrencyInput('€1.234,56')).toBeCloseTo(1.23456, 4);
  });
});

describe('isSupportedCurrency', () => {
  it('should return true for supported currencies', () => {
    for (const currency of SUPPORTED_CURRENCIES) {
      expect(isSupportedCurrency(currency)).toBe(true);
    }
  });

  it('should return false for unsupported currencies', () => {
    expect(isSupportedCurrency('XYZ')).toBe(false);
    expect(isSupportedCurrency('BTC')).toBe(false);
  });
});

describe('getMinorUnitMultiplier', () => {
  it('should return 1 for JPY', () => {
    expect(getMinorUnitMultiplier('JPY')).toBe(1);
  });

  it('should return 100 for other currencies', () => {
    expect(getMinorUnitMultiplier('USD')).toBe(100);
    expect(getMinorUnitMultiplier('EUR')).toBe(100);
    expect(getMinorUnitMultiplier('GBP')).toBe(100);
  });
});
