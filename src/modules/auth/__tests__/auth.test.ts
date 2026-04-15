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

    it('should invalidate the old refresh token after use (prevent replay attacks)', async () => {
      await authService.register('replay@example.com', 'password123', 'Test User');
      const tokens = await authService.login('replay@example.com', 'password123');

      // Wait >1s so the refreshed token gets a different `iat` than the login token
      // (JWT is deterministic for the same payload+timestamp)
      await new Promise((r) => setTimeout(r, 1100));

      // First refresh should succeed
      const newTokens = await authService.refreshAccessToken(tokens.refreshToken);
      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.refreshToken).toBeDefined();

      // Reusing the old refresh token should fail
      await expect(authService.refreshAccessToken(tokens.refreshToken)).rejects.toThrow('Invalid refresh token');
    });

    it('should allow using the new refresh token after rotation', async () => {
      await authService.register('rotation@example.com', 'password123', 'Test User');
      const tokens = await authService.login('rotation@example.com', 'password123');

      // Rotate tokens
      const newTokens = await authService.refreshAccessToken(tokens.refreshToken);

      // The new refresh token should work
      const thirdTokens = await authService.refreshAccessToken(newTokens.refreshToken);
      expect(thirdTokens.accessToken).toBeDefined();
      expect(thirdTokens.refreshToken).toBeDefined();
    });
  });
});
