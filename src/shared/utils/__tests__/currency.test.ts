import {
  formatCurrency,
  CURRENCY_LOCALE_MAP,
  parseCurrencyInput,
  isSupportedCurrency,
  getMinorUnitMultiplier,
  SUPPORTED_CURRENCIES,
} from '../currency';

describe('formatCurrency', () => {
  describe('USD formatting', () => {
    it('should format USD with en-US locale by default', () => {
      const result = formatCurrency(1234.56, 'USD');
      expect(result).toBe('$1,234.56');
    });

    it('should format zero amount', () => {
      const result = formatCurrency(0, 'USD');
      expect(result).toBe('$0.00');
    });
  });

  describe('EUR formatting', () => {
    it('should format EUR with German locale by default', () => {
      const result = formatCurrency(1234.56, 'EUR');
      // de-DE locale uses period as thousands separator and comma as decimal
      expect(result).toContain('€');
      expect(result).not.toContain('$');
    });

    it('should not use USD symbol for EUR amounts', () => {
      const result = formatCurrency(1234.56, 'EUR');
      expect(result).not.toBe('$1,234.56');
    });
  });

  describe('GBP formatting', () => {
    it('should format GBP with en-GB locale by default', () => {
      const result = formatCurrency(1234.56, 'GBP');
      expect(result).toContain('£');
      expect(result).not.toContain('$');
    });
  });

  describe('JPY formatting', () => {
    it('should format JPY with ja-JP locale by default', () => {
      const result = formatCurrency(1234, 'JPY');
      // ja-JP locale may use fullwidth yen sign (￥) or halfwidth (¥)
      expect(result).toMatch(/[¥￥]/);
      expect(result).not.toContain('$');
    });

    it('should not show decimal places for JPY', () => {
      const result = formatCurrency(1234, 'JPY');
      expect(result).not.toContain('.');
    });
  });

  describe('CAD formatting', () => {
    it('should format CAD with en-CA locale by default', () => {
      const result = formatCurrency(1234.56, 'CAD');
      expect(result).toContain('$');
      expect(result).toContain('1,234.56');
    });
  });

  describe('AUD formatting', () => {
    it('should format AUD with en-AU locale by default', () => {
      const result = formatCurrency(1234.56, 'AUD');
      expect(result).toContain('$');
      expect(result).toContain('1,234.56');
    });
  });

  describe('custom locale override', () => {
    it('should use provided locale instead of default mapping', () => {
      const result = formatCurrency(1234.56, 'EUR', 'fr-FR');
      expect(result).toContain('€');
    });

    it('should allow en-US locale for EUR when explicitly passed', () => {
      const result = formatCurrency(1234.56, 'EUR', 'en-US');
      expect(result).toBe('€1,234.56');
    });
  });

  describe('fallback for unknown currencies', () => {
    it('should fall back to en-US for unmapped currency codes', () => {
      const result = formatCurrency(1234.56, 'CHF');
      // Should not throw and should use en-US formatting
      expect(result).toContain('1,234.56');
    });
  });
});

describe('CURRENCY_LOCALE_MAP', () => {
  it('should have entries for all supported currencies', () => {
    for (const currency of SUPPORTED_CURRENCIES) {
      expect(CURRENCY_LOCALE_MAP).toHaveProperty(currency);
    }
  });

  it('should map USD to en-US', () => {
    expect(CURRENCY_LOCALE_MAP['USD']).toBe('en-US');
  });

  it('should map EUR to de-DE', () => {
    expect(CURRENCY_LOCALE_MAP['EUR']).toBe('de-DE');
  });

  it('should map GBP to en-GB', () => {
    expect(CURRENCY_LOCALE_MAP['GBP']).toBe('en-GB');
  });

  it('should map JPY to ja-JP', () => {
    expect(CURRENCY_LOCALE_MAP['JPY']).toBe('ja-JP');
  });
});

describe('parseCurrencyInput', () => {
  it('should parse a dollar amount', () => {
    expect(parseCurrencyInput('$1,234.56')).toBeCloseTo(1234.56);
  });

  it('should parse a plain number', () => {
    expect(parseCurrencyInput('100')).toBe(100);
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
