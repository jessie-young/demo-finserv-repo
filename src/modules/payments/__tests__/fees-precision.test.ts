import { PaymentService } from '../service/payment.service';

describe('Fee Calculation Precision (integer cents)', () => {
  let service: PaymentService;

  beforeEach(() => {
    service = new PaymentService();
  });

  describe('calculateFees', () => {
    it('should return exact fee and total for a $100 payment', () => {
      const result = service.calculateFees(100);
      // 2.9% of $100 = $2.90, + $0.30 fixed = $3.20
      expect(result.fee).toBe(3.2);
      expect(result.total).toBe(103.2);
    });

    it('should return exact fee for a $10 payment', () => {
      const result = service.calculateFees(10);
      // 2.9% of $10 = $0.29, + $0.30 fixed = $0.59
      expect(result.fee).toBe(0.59);
      expect(result.total).toBe(10.59);
    });

    it('should return exact fee for a $10,000 payment', () => {
      const result = service.calculateFees(10000);
      // 2.9% of $10,000 = $290.00, + $0.30 fixed = $290.30
      expect(result.fee).toBe(290.3);
      expect(result.total).toBe(10290.3);
    });

    it('should avoid floating-point drift on amounts that trigger 0.1+0.2 style errors', () => {
      // $0.10 payment: 2.9% of $0.10 = $0.003 → rounds to $0.00 in cents, + $0.30 = $0.30
      const result = service.calculateFees(0.1);
      expect(result.fee).toBe(0.3);
      expect(result.total).toBe(0.4);
    });

    it('should produce cent-precise results for $19.99', () => {
      const result = service.calculateFees(19.99);
      // 2.9% of 1999 cents = 57.971 → rounds to 58 cents = $0.58, + 30 cents = 88 cents
      expect(result.fee).toBe(0.88);
      expect(result.total).toBe(20.87);
    });

    it('should handle many sequential fee calculations without accumulating errors', () => {
      let totalFees = 0;
      for (let i = 0; i < 1000; i++) {
        const result = service.calculateFees(33.33);
        totalFees += Math.round(result.fee * 100);
      }
      // Each fee: 2.9% of 3333 cents = 96.657 → 97 cents + 30 cents = 127 cents = $1.27
      // 1000 × 127 = 127000 cents
      expect(totalFees).toBe(127000);
    });
  });

  describe('splitPayment', () => {
    it('should split $100 among 3 people with correct remainder distribution', () => {
      const shares = service.splitPayment(100, 3);
      expect(shares).toHaveLength(3);
      // 10000 cents / 3 = 3333 cents each, remainder 1 cent goes to first person
      expect(shares[0]).toBe(33.34);
      expect(shares[1]).toBe(33.33);
      expect(shares[2]).toBe(33.33);
    });

    it('should have shares that sum exactly to the original amount', () => {
      const shares = service.splitPayment(100, 3);
      const totalCents = shares.reduce((sum, s) => sum + Math.round(s * 100), 0);
      expect(totalCents).toBe(10000);
    });

    it('should split evenly when there is no remainder', () => {
      const shares = service.splitPayment(100, 4);
      expect(shares).toEqual([25, 25, 25, 25]);
    });

    it('should split $10 among 7 people precisely', () => {
      const shares = service.splitPayment(10, 7);
      expect(shares).toHaveLength(7);
      // 1000 cents / 7 = 142 each, remainder 6 → first 6 get 143 cents
      const totalCents = shares.reduce((sum, s) => sum + Math.round(s * 100), 0);
      expect(totalCents).toBe(1000);
      expect(shares[0]).toBe(1.43);
      expect(shares[6]).toBe(1.42);
    });

    it('should not accumulate floating-point errors across many splits', () => {
      for (let participants = 2; participants <= 20; participants++) {
        const shares = service.splitPayment(99.99, participants);
        const totalCents = shares.reduce((sum, s) => sum + Math.round(s * 100), 0);
        expect(totalCents).toBe(9999);
      }
    });
  });

  describe('calculateRunningBalance', () => {
    it('should produce exact balances for simple additions', () => {
      const balances = service.calculateRunningBalance(100, [0.1, 0.2, 0.3]);
      expect(balances).toEqual([100.1, 100.3, 100.6]);
    });

    it('should not drift after many small additions of 0.1', () => {
      // In floating point: 0.1 added 10 times !== 1.0
      const amounts = Array(10).fill(0.1);
      const balances = service.calculateRunningBalance(0, amounts);
      expect(balances[balances.length - 1]).toBe(1.0);
    });

    it('should handle mixed credits and debits without drift', () => {
      const balances = service.calculateRunningBalance(1000, [
        -99.99, 50.01, -0.01, -0.01,
      ]);
      expect(balances).toEqual([900.01, 950.02, 950.01, 950.0]);
    });

    it('should handle large sequences without precision loss', () => {
      const amounts = Array(10000).fill(0.01);
      const balances = service.calculateRunningBalance(0, amounts);
      // 10000 × 1 cent = 100.00
      expect(balances[balances.length - 1]).toBe(100.0);
    });
  });
});
