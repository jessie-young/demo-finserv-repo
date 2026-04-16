import { AuthService, _resetAuthStore } from '../service/auth.service';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    _resetAuthStore();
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

    it('should invalidate the old refresh token after use', async () => {
      await authService.register('test@example.com', 'password123', 'Test User');
      const tokens = await authService.login('test@example.com', 'password123');

      // First refresh should succeed
      await authService.refreshAccessToken(tokens.refreshToken);

      // Reusing the same refresh token should fail
      await expect(authService.refreshAccessToken(tokens.refreshToken)).rejects.toThrow('Invalid refresh token');
    });

    it('should allow using the new refresh token after rotation', async () => {
      await authService.register('test@example.com', 'password123', 'Test User');
      const tokens = await authService.login('test@example.com', 'password123');

      // Refresh to get a new token pair
      const newTokens = await authService.refreshAccessToken(tokens.refreshToken);

      // The new refresh token should work
      const newerTokens = await authService.refreshAccessToken(newTokens.refreshToken);
      expect(newerTokens.accessToken).toBeDefined();
      expect(newerTokens.refreshToken).toBeDefined();
    });

    it('should reject an invalid refresh token', async () => {
      await expect(authService.refreshAccessToken('invalid-token')).rejects.toThrow('Invalid refresh token');
    });
  });
});
