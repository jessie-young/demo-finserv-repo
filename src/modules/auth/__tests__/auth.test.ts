import { AuthService } from '../service/auth.service';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
  });

  describe('register', () => {
    it('should create a new user', async () => {
      const user = await authService.register('test@example.com', 'password123', 'Test User');
      expect(user.email).toBe('test@example.com');
      expect(user.name).toBe('Test User');
      expect(user.role).toBe('user');
    });
  });

  describe('login', () => {
    it('should return tokens for valid credentials', async () => {
      await authService.register('test@example.com', 'password123', 'Test User');
      const tokens = await authService.login('test@example.com', 'password123');
      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();
    });

    it('should reject invalid credentials', async () => {
      await authService.register('test@example.com', 'password123', 'Test User');
      await expect(authService.login('test@example.com', 'wrong')).rejects.toThrow('Invalid credentials');
    });
  });

  describe('refreshAccessToken', () => {
    it('should issue new tokens with a valid refresh token', async () => {
      await authService.register('test@example.com', 'password123', 'Test User');
      const tokens = await authService.login('test@example.com', 'password123');
      const newTokens = await authService.refreshAccessToken(tokens.refreshToken);
      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.refreshToken).toBeDefined();
    });

    it('should invalidate the old refresh token after use (prevents replay)', async () => {
      await authService.register('replay@example.com', 'password123', 'Replay User');
      const tokens = await authService.login('replay@example.com', 'password123');

      // Ensure the rotated token has a different `iat` than the original so
      // signatures diverge and the old token cannot coincidentally be re-added.
      await new Promise((resolve) => setTimeout(resolve, 1100));

      // First refresh succeeds.
      await authService.refreshAccessToken(tokens.refreshToken);

      // Reusing the same (now-consumed) refresh token must be rejected.
      await expect(authService.refreshAccessToken(tokens.refreshToken)).rejects.toThrow(
        'Invalid refresh token'
      );
    });

    it('should issue a fresh refresh token that remains usable after rotation', async () => {
      await authService.register('rotate@example.com', 'password123', 'Rotate User');
      const tokens = await authService.login('rotate@example.com', 'password123');

      await new Promise((resolve) => setTimeout(resolve, 1100));
      const rotated = await authService.refreshAccessToken(tokens.refreshToken);

      // The newly issued refresh token should still be valid for a subsequent refresh.
      const next = await authService.refreshAccessToken(rotated.refreshToken);
      expect(next.accessToken).toBeDefined();
      expect(next.refreshToken).toBeDefined();
    });
  });
});
