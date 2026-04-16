import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { User, TokenPair } from '../../../shared/types';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

// In-memory user store (would be a database in production)
const users: Map<string, User> = new Map();
const refreshTokens: Set<string> = new Set();

/** @internal Reset in-memory stores — for testing only */
export function _resetAuthStore(): void {
  users.clear();
  refreshTokens.clear();
}

export class AuthService {
  async register(email: string, password: string, name: string): Promise<User> {
    if (users.has(email)) {
      throw new Error('User already exists');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user: User = {
      id: uuidv4(),
      email,
      name,
      role: 'user',
      passwordHash,
      createdAt: new Date(),
    };

    users.set(email, user);
    return user;
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const user = users.get(email);
    if (!user) {
      throw new Error('Invalid credentials');
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new Error('Invalid credentials');
    }

    user.lastLogin = new Date();
    return this.generateTokenPair(user);
  }

  async refreshAccessToken(refreshToken: string): Promise<TokenPair> {
    // Verify the refresh token is valid
    if (!refreshTokens.has(refreshToken)) {
      throw new Error('Invalid refresh token');
    }

    try {
      const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { userId: string; email: string };

      // Find user
      const user = users.get(payload.email);
      if (!user) {
        throw new Error('User not found');
      }

      // Invalidate the old refresh token to prevent reuse/replay attacks
      refreshTokens.delete(refreshToken);

      // Generate new token pair
      return this.generateTokenPair(user);
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  async logout(refreshToken: string): Promise<void> {
    refreshTokens.delete(refreshToken);
  }

  verifyAccessToken(token: string): { userId: string; email: string; role: string } {
    try {
      return jwt.verify(token, JWT_SECRET) as { userId: string; email: string; role: string };
    } catch {
      throw new Error('Invalid or expired token');
    }
  }

  private generateTokenPair(user: User): TokenPair {
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, email: user.email, jti: uuidv4() },
      JWT_REFRESH_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );

    refreshTokens.add(refreshToken);
    return { accessToken, refreshToken };
  }
}
