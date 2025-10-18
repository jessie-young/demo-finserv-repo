import { Router, Request, Response } from 'express';
import { AuthService } from '../service/auth.service';

const router = Router();
const authService = new AuthService();

router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ code: 'MISSING_FIELDS', message: 'Email, password, and name are required' });
    }
    const user = await authService.register(email, password, name);
    const { passwordHash, ...safeUser } = user;
    res.status(201).json(safeUser);
  } catch (error: any) {
    res.status(409).json({ code: 'USER_EXISTS', message: error.message });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const tokens = await authService.login(email, password);
    res.json(tokens);
  } catch (error: any) {
    res.status(401).json({ code: 'INVALID_CREDENTIALS', message: error.message });
  }
});

router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    const tokens = await authService.refreshAccessToken(refreshToken);
    res.json(tokens);
  } catch (error: any) {
    res.status(401).json({ code: 'INVALID_TOKEN', message: error.message });
  }
});

router.post('/logout', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);
    res.status(204).send();
  } catch (error: any) {
    res.status(400).json({ code: 'LOGOUT_FAILED', message: error.message });
  }
});

export default router;
