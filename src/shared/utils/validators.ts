export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function isValidAccountId(id: string): boolean {
  return /^ACC-[A-Z0-9]{8}$/.test(id);
}

export function isValidPaymentReference(ref: string): boolean {
  return /^PAY-[A-Z0-9]{12}$/.test(ref);
}

export function sanitizeString(input: string): string {
  return input.replace(/[<>&"']/g, (char) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      '"': '&quot;',
      "'": '&#x27;',
    };
    return entities[char] || char;
  });
}

export function isPositiveAmount(amount: number): boolean {
  return amount > 0 && isFinite(amount);
}
