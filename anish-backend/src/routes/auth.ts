import { Router, Request, Response, NextFunction } from 'express';
import { User } from '../../../subhankari-database/src/models/User';
import { hashPassword, signToken, verifyPassword, verifyToken } from '../utils/authCrypto';
import { sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';

const router = Router();

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, color } = req.body || {};

    if (!name || !email || !password) {
      res.status(400).json({ error: 'Validation Error', message: 'Name, email, and password are required' });
      return;
    }

    if (String(password).length < 6) {
      res.status(400).json({ error: 'Validation Error', message: 'Password must be at least 6 characters' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      res.status(409).json({ error: 'Conflict', message: 'An account with this email already exists' });
      return;
    }

    const pickedColor =
      typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)
        ? color
        : AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      name: sanitizeBlockContent(String(name)).slice(0, 60),
      email: normalizedEmail,
      passwordHash: hashPassword(String(password)),
      color: pickedColor,
    });

    const token = signToken({
      id: String(user._id),
      email: user.email,
      name: user.name,
      color: user.color,
    });

    res.status(201).json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        color: user.color,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Validation Error', message: 'Email and password are required' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user || !verifyPassword(String(password), user.passwordHash)) {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid email or password' });
      return;
    }

    const token = signToken({
      id: String(user._id),
      email: user.email,
      name: user.name,
      color: user.color,
    });

    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        color: user.color,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const payload = token ? verifyToken(token) : null;

    if (!payload) {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired session' });
      return;
    }

    const user = await User.findById(payload.sub).lean();
    if (!user) {
      res.status(401).json({ error: 'Unauthorized', message: 'User no longer exists' });
      return;
    }

    res.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        color: user.color,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
