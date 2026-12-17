import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { User } from '../../../subhankari-database/src/models/User';
import { OtpCode, OtpPurpose } from '../../../subhankari-database/src/models/OtpCode';
import { hashPassword, signToken, verifyPassword, verifyToken } from '../utils/authCrypto';
import { sendOtpEmail } from '../utils/mailer';
import { sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';

const router = Router();

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp.trim()).digest('hex');
}

async function createAndSendOtp(
  email: string,
  purpose: OtpPurpose,
  recipientName?: string
): Promise<void> {
  const otp = generateSixDigitOtp();
  await OtpCode.findOneAndUpdate(
    { email, purpose },
    {
      email,
      purpose,
      otpHash: hashOtp(otp),
      attempts: 0,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
    { upsert: true, new: true }
  );
  await sendOtpEmail({ to: email, otp, purpose, recipientName });
}

async function verifyStoredOtp(
  email: string,
  purpose: OtpPurpose,
  otpInput: string
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const record = await OtpCode.findOne({ email, purpose });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) await OtpCode.deleteOne({ _id: record._id });
    return { ok: false, status: 400, message: 'Verification code expired or not found. Please request a new code.' };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await OtpCode.deleteOne({ _id: record._id });
    return { ok: false, status: 429, message: 'Too many invalid attempts. Please request a new code.' };
  }

  const incomingHash = hashOtp(otpInput);
  if (incomingHash !== record.otpHash) {
    record.attempts += 1;
    await record.save();
    return {
      ok: false,
      status: 400,
      message: `Invalid verification code (${MAX_OTP_ATTEMPTS - record.attempts} attempts remaining).`,
    };
  }

  await OtpCode.deleteOne({ _id: record._id });
  return { ok: true };
}

// POST /api/auth/register/send-otp
router.post('/register/send-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password } = req.body || {};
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

    await createAndSendOtp(normalizedEmail, 'signup', sanitizeBlockContent(String(name)).slice(0, 60));
    res.json({
      message: `Verification code sent to ${normalizedEmail}`,
      expiresInMinutes: 10,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register/verify
router.post('/register/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, color, otp } = req.body || {};
    if (!name || !email || !password || !otp) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Name, email, password, and 6-digit verification code are required',
      });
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

    const check = await verifyStoredOtp(normalizedEmail, 'signup', String(otp));
    if (!check.ok) {
      res.status(check.status).json({ error: 'InvalidOTP', message: check.message });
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
        avatarUrl: user.avatarUrl || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register (legacy direct register kept for backwards compatibility)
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
        avatarUrl: user.avatarUrl || '',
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

    if (!user || !user.passwordHash || !verifyPassword(String(password), user.passwordHash)) {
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
        avatarUrl: user.avatarUrl || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password/send-otp
router.post('/forgot-password/send-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      res.status(400).json({ error: 'Validation Error', message: 'Email address is required' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'No account found with this email address' });
      return;
    }
    if (!user.passwordHash && user.authProvider === 'google') {
      res.status(400).json({
        error: 'GoogleAccount',
        message: 'This account uses Google Sign-In. Please continue with Google.',
      });
      return;
    }

    await createAndSendOtp(normalizedEmail, 'forgot-password', user.name);
    res.json({
      message: `Password reset code sent to ${normalizedEmail}`,
      expiresInMinutes: 10,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password/verify
router.post('/forgot-password/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp, newPassword } = req.body || {};
    if (!email || !otp || !newPassword) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Email, 6-digit verification code, and new password are required',
      });
      return;
    }
    if (String(newPassword).length < 6) {
      res.status(400).json({ error: 'Validation Error', message: 'New password must be at least 6 characters' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'No account found with this email address' });
      return;
    }

    const check = await verifyStoredOtp(normalizedEmail, 'forgot-password', String(otp));
    if (!check.ok) {
      res.status(check.status).json({ error: 'InvalidOTP', message: check.message });
      return;
    }

    user.passwordHash = hashPassword(String(newPassword));
    await user.save();

    res.json({
      message: 'Password reset successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password (verify current password and set new password)
router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, currentPassword, newPassword } = req.body || {};
    if (!email || !currentPassword || !newPassword) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Email, current password, and new password are required',
      });
      return;
    }

    if (String(newPassword).length < 6) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'New password must be at least 6 characters',
      });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'No account found with this email address' });
      return;
    }

    if (!user.passwordHash) {
      res.status(400).json({
        error: 'GoogleAccount',
        message: 'This account uses Google Sign-In. Please continue with Google.',
      });
      return;
    }

    if (!verifyPassword(String(currentPassword), user.passwordHash)) {
      res.status(401).json({ error: 'Unauthorized', message: 'Current password is incorrect' });
      return;
    }

    if (String(currentPassword) === String(newPassword)) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'New password must be different from your current password',
      });
      return;
    }

    user.passwordHash = hashPassword(String(newPassword));
    await user.save();

    res.json({
      message: 'Password updated successfully. You can now sign in with your new password.',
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
        avatarUrl: user.avatarUrl || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/google/config
router.get('/google/config', (_req: Request, res: Response) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  res.json({
    enabled: Boolean(clientId),
    clientId,
  });
});

// POST /api/auth/google
router.post('/google', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { credential } = req.body || {};
    if (!credential || typeof credential !== 'string') {
      res.status(400).json({ error: 'Validation Error', message: 'Google credential token is required' });
      return;
    }

    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (!expectedClientId) {
      res.status(503).json({
        error: 'Not Configured',
        message: 'GOOGLE_CLIENT_ID is not configured on the backend server',
      });
      return;
    }

    // Verify Google ID token with Google's tokeninfo endpoint
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Unauthorized', message: 'Invalid Google ID token' });
      return;
    }

    const tokenInfo = (await verifyRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: string;
      name?: string;
      picture?: string;
      aud?: string;
    };

    if (tokenInfo.aud !== expectedClientId) {
      res.status(401).json({ error: 'Unauthorized', message: 'Google token audience mismatch' });
      return;
    }

    if (!tokenInfo.email || tokenInfo.email_verified !== 'true') {
      res.status(401).json({ error: 'Unauthorized', message: 'Google account email is not verified' });
      return;
    }

    const normalizedEmail = tokenInfo.email.toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      const pickedColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      user = await User.create({
        name: sanitizeBlockContent(tokenInfo.name || normalizedEmail.split('@')[0]).slice(0, 60),
        email: normalizedEmail,
        authProvider: 'google',
        googleId: tokenInfo.sub,
        avatarUrl: tokenInfo.picture,
        color: pickedColor,
      });
    } else if (
      (!user.googleId && tokenInfo.sub) ||
      (tokenInfo.picture && user.avatarUrl !== tokenInfo.picture)
    ) {
      if (tokenInfo.sub) user.googleId = tokenInfo.sub;
      if (tokenInfo.picture) user.avatarUrl = tokenInfo.picture;
      await user.save();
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
        avatarUrl: user.avatarUrl || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;

// Auth Routes: handles OTP registration, login, password reset, and Google OAuth.
