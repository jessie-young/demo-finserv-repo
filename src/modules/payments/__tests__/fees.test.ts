import { PaymentService } from '../service/payment.service';

describe('Fee Calculations', () => {
  let service: PaymentService;

  beforeEach(() => {
    service = new PaymentService();
  });

  it('should calculate fees for small amounts', () => {
    const result = service.calculateFees(10);
    expect(result.fee).toBeCloseTo(0.59, 2);
  });

  it('should calculate fees for large amounts', () => {
    const result = service.calculateFees(10000);
    expect(result.fee).toBeCloseTo(290.30, 2);
  });

  it('should split payments evenly', () => {
    const shares = service.splitPayment(100, 3);
    expect(shares.length).toBe(3);
    // Note: This test doesn't verify precision — 100/3 = 33.333...
    // which is a floating point issue for monetary amounts
    const total = shares.reduce((sum, s) => sum + s, 0);
    expect(total).toBeCloseTo(100, 10);
  });
});
