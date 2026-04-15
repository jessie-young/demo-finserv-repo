import { formatCurrency, parseCurrencyInput, isSupportedCurrency, getMinorUnitMultiplier } from '../currency';

describe('formatCurrency', () => {
  it('should format USD with US locale by default', () => {
    const result = formatCurrency(1234.56, 'USD');
    expect(result).toBe('$1,234.56');
  });

  it('should format EUR with correct currency symbol and locale', () => {
    const result = formatCurrency(1234.56, 'EUR');
    // de-DE locale uses period as thousands separator and comma as decimal
    expect(result).toContain('€');
    expect(result).toMatch(/1[.]234,56/);
  });

  it('should format GBP with correct currency symbol and locale', () => {
    const result = formatCurrency(1234.56, 'GBP');
    expect(result).toContain('£');
    expect(result).toContain('1,234.56');
  });

  it('should format JPY without decimal places', () => {
    const result = formatCurrency(1234, 'JPY');
    // ja-JP locale uses fullwidth yen sign (￥)
    expect(result).toMatch(/[¥￥]/);
    // JPY has no minor units, so no decimal portion expected
    expect(result).not.toContain('.');
  });

  it('should format CAD with Canadian locale', () => {
    const result = formatCurrency(1234.56, 'CAD');
    expect(result).toContain('$');
    expect(result).toContain('1,234.56');
  });

  it('should format AUD with Australian locale', () => {
    const result = formatCurrency(1234.56, 'AUD');
    expect(result).toContain('$');
    expect(result).toContain('1,234.56');
  });

  it('should use explicit locale override when provided', () => {
    // Force EUR to use en-US locale
    const result = formatCurrency(1234.56, 'EUR', 'en-US');
    expect(result).toContain('€');
    expect(result).toContain('1,234.56');
  });

  it('should fall back to en-US for unknown currency codes', () => {
    const result = formatCurrency(1234.56, 'CHF');
    // Should not throw and should use en-US as fallback
    expect(result).toContain('1,234.56');
  });

  it('should not show $ symbol for EUR (regression for issue #1)', () => {
    const result = formatCurrency(1234.56, 'EUR');
    expect(result).not.toContain('$');
    expect(result).toContain('€');
  });

  it('should not show $ symbol for GBP (regression for issue #1)', () => {
    const result = formatCurrency(1234.56, 'GBP');
    expect(result).not.toContain('$');
    expect(result).toContain('£');
  });

  it('should not show $ symbol for JPY (regression for issue #1)', () => {
    const result = formatCurrency(1234, 'JPY');
    expect(result).not.toContain('$');
    expect(result).toMatch(/[¥￥]/);
  });
});

describe('parseCurrencyInput', () => {
  it('should parse a plain number', () => {
    expect(parseCurrencyInput('1234.56')).toBe(1234.56);
  });

  it('should strip currency symbols', () => {
    expect(parseCurrencyInput('$1,234.56')).toBe(1234.56);
  });

  it('should strip euro symbol', () => {
    expect(parseCurrencyInput('€1.234,56')).toBeCloseTo(1.23456, 5);
  });
});

describe('isSupportedCurrency', () => {
  it('should return true for supported currencies', () => {
    expect(isSupportedCurrency('USD')).toBe(true);
    expect(isSupportedCurrency('EUR')).toBe(true);
    expect(isSupportedCurrency('GBP')).toBe(true);
    expect(isSupportedCurrency('JPY')).toBe(true);
  });

  it('should return false for unsupported currencies', () => {
    expect(isSupportedCurrency('BTC')).toBe(false);
    expect(isSupportedCurrency('XYZ')).toBe(false);
  });
});

describe('getMinorUnitMultiplier', () => {
  it('should return 1 for JPY', () => {
    expect(getMinorUnitMultiplier('JPY')).toBe(1);
  });

  it('should return 100 for other currencies', () => {
    expect(getMinorUnitMultiplier('USD')).toBe(100);
    expect(getMinorUnitMultiplier('EUR')).toBe(100);
  });
});
