import { PaymentService } from '../service/payment.service';

describe('PaymentService', () => {
  let service: PaymentService;

  beforeEach(() => {
    service = new PaymentService();
  });

  describe('calculateFees', () => {
    it('should calculate fees for a payment', () => {
      const result = service.calculateFees(100);
      expect(result.fee).toBeCloseTo(3.20, 2);
      expect(result.total).toBeCloseTo(103.20, 2);
    });
  });

  describe('splitPayment', () => {
    it('should split a payment evenly', () => {
      const shares = service.splitPayment(100, 4);
      expect(shares).toHaveLength(4);
      expect(shares[0]).toBe(25);
    });
  });
});
