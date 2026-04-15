import { PaymentService } from '../service/payment.service';

/**
 * Regression tests for GitHub Issue #5:
 * Payment fee calculations were using floating-point arithmetic on dollar
 * amounts, causing rounding errors at scale (≈15% of transactions off by
 * ≥0.01 cents). All monetary arithmetic now uses integer cents internally.
 */
describe('Floating-point monetary regression (#5)', () => {
  let service: PaymentService;

  beforeEach(() => {
    service = new PaymentService();
  });

  describe('calculateFees', () => {
    it('should return exact cent values for $19.99 (the reported case)', () => {
      const { fee, total } = service.calculateFees(19.99);
      // 19.99 * 0.029 = 0.57971 → rounds to 58 cents; + 30 cents = 88 cents
      expect(fee).toBe(0.88);
      expect(total).toBe(20.87);
    });

    it('should return exact cent values for $0.10 (classic 0.1+0.2 trap)', () => {
      const { fee, total } = service.calculateFees(0.1);
      // 10 cents * 0.029 = 0.29 → rounds to 0 cents; + 30 cents = 30 cents
      expect(fee).toBe(0.30);
      expect(total).toBe(0.40);
    });

    it('should produce consistent results across 10 000 typical transactions', () => {
      const amounts = Array.from({ length: 10000 }, (_, i) => +(1 + i * 0.01).toFixed(2));
      for (const amount of amounts) {
        const { fee, total } = service.calculateFees(amount);
        // Every returned value must be an exact cent (no floating-point dust)
        expect(Math.round(fee * 100) / 100).toBe(fee);
        expect(Math.round(total * 100) / 100).toBe(total);
        // total must exactly equal amount + fee
        expect(total).toBe(+(amount + fee).toFixed(2));
      }
    });
  });

  describe('splitPayment', () => {
    it('should split $100 among 3 people without losing a cent', () => {
      const shares = service.splitPayment(100, 3);
      expect(shares).toHaveLength(3);
      // Sum must equal the original amount exactly
      const sum = shares.reduce((a, b) => a + b, 0);
      expect(sum).toBe(100);
      // Two people pay 33.34, one pays 33.32 — difference ≤ 1 cent
      for (const s of shares) {
        expect(Math.round(s * 100) / 100).toBe(s);
      }
    });

    it('should split $10 among 7 people without precision dust', () => {
      const shares = service.splitPayment(10, 7);
      const sumCents = shares.reduce((a, b) => a + Math.round(b * 100), 0);
      expect(sumCents).toBe(1000);
    });

    it('should handle even splits exactly', () => {
      const shares = service.splitPayment(100, 4);
      expect(shares).toEqual([25, 25, 25, 25]);
    });
  });

  describe('calculateRunningBalance', () => {
    it('should not accumulate drift over many small additions', () => {
      // 0.1 added 1000 times should yield exactly 100.00 added to the start
      const amounts = Array(1000).fill(0.1);
      const balances = service.calculateRunningBalance(0, amounts);
      expect(balances[balances.length - 1]).toBe(100);
    });

    it('should return exact cent values for mixed credits and debits', () => {
      const balances = service.calculateRunningBalance(100, [19.99, -5.50, 0.01]);
      expect(balances).toEqual([119.99, 114.49, 114.50]);
    });
  });
});
