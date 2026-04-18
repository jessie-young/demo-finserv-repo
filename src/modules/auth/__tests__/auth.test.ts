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

    it('should invalidate the old refresh token after use to prevent replay', async () => {
      await authService.register('replay@example.com', 'password123', 'Replay User');
      const tokens = await authService.login('replay@example.com', 'password123');

      // First refresh succeeds.
      await authService.refreshAccessToken(tokens.refreshToken);

      // Reusing the same refresh token must fail.
      await expect(authService.refreshAccessToken(tokens.refreshToken)).rejects.toThrow(
        'Invalid refresh token'
      );
    });

    it('should allow the newly issued refresh token to be used exactly once', async () => {
      await authService.register('rotate@example.com', 'password123', 'Rotate User');
      const tokens = await authService.login('rotate@example.com', 'password123');

      const rotated = await authService.refreshAccessToken(tokens.refreshToken);
      const rotatedAgain = await authService.refreshAccessToken(rotated.refreshToken);

      expect(rotatedAgain.accessToken).toBeDefined();
      expect(rotatedAgain.refreshToken).toBeDefined();

      // The intermediate refresh token is now also invalidated.
      await expect(authService.refreshAccessToken(rotated.refreshToken)).rejects.toThrow(
        'Invalid refresh token'
      );
    });
  });
});
