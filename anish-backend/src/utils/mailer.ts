import nodemailer from 'nodemailer';

interface SendOtpEmailParams {
  to: string;
  otp: string;
  purpose: 'signup' | 'forgot-password';
  recipientName?: string;
}

function buildOtpEmailHtml(params: SendOtpEmailParams): { subject: string; html: string; text: string } {
  const isSignup = params.purpose === 'signup';
  const subject = isSignup
    ? 'SyncDoc — Verify your email address'
    : 'SyncDoc — Password reset verification';

  const heading = isSignup ? 'Verify your email address' : 'Reset your password';
  const greeting = params.recipientName ? `Hi ${params.recipientName},` : 'Hi there,';
  const intro = isSignup
    ? 'Thanks for signing up for SyncDoc. Please use the verification code below to finish creating your account:'
    : 'We received a request to reset your SyncDoc account password. Please use the verification code below to continue:';

  const text = `${greeting}\n\n${intro}\n\nYour verification code: ${params.otp}\n\nThis code will expire in 10 minutes.\nIf you did not request this, you can safely ignore this message.\n\n— SyncDoc Team`;

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
  <div style="max-width:520px;margin:0 auto;">
    <p style="margin:0 0 16px;font-size:15px;font-weight:600;color:#4f46e5;">SyncDoc</p>
    <h2 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">${heading}</h2>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">${greeting}</p>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">${intro}</p>
    <p style="margin:0 0 18px;font-size:15px;color:#0f172a;">
      Verification code: <strong style="font-family:monospace;font-size:18px;letter-spacing:2px;color:#4f46e5;">${params.otp}</strong>
    </p>
    <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#64748b;">
      This code will expire in 10 minutes. If you did not request this, you can safely ignore this message.
    </p>
    <p style="margin:0;font-size:13px;color:#64748b;">— SyncDoc Team</p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

export async function sendOtpEmail(params: SendOtpEmailParams): Promise<void> {
  const { subject, html, text } = buildOtpEmailHtml(params);
  const gasUrl = process.env.GAS_MAILER_URL?.trim();

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
  const smtpFrom = process.env.SMTP_FROM?.trim() || `SyncDoc <${smtpUser}>`;

  // Option 1: Google Apps Script Web App Webhook (bypasses SMTP port blocks on cloud hosts)
  if (gasUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        signal: controller.signal,
        body: JSON.stringify({
          to: params.to,
          subject,
          html,
          text,
        }),
      });
      if (res.ok) {
        const bodyText = await res.text().catch(() => '');
        try {
          const parsed = JSON.parse(bodyText) as { ok?: boolean; error?: string };
          if (parsed.ok !== false) return;
          throw new Error(parsed.error || 'Google Apps Script returned ok=false');
        } catch {
          return;
        }
      }
      throw new Error(`Google Apps Script mailer failed (${res.status})`);
    } catch (gasErr) {
      if (!smtpUser || !smtpPass) throw gasErr;
      console.warn('[Mailer] GAS_MAILER_URL failed, falling back to Gmail SMTP:', gasErr);
    } finally {
      clearTimeout(timer);
    }
  }

  // Option 2: Gmail SMTP via Nodemailer + App Password (short timeouts so cloud hosts fail fast)
  if (!smtpUser || !smtpPass) {
    throw new Error('Email service is not configured (set GAS_MAILER_URL or SMTP_USER/SMTP_PASS).');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: smtpFrom,
    replyTo: smtpUser,
    to: params.to,
    subject,
    text,
    html,
  });
}

// Mailer: relays OTP verification and reset emails via Apps Script webhook.

// Delivery Reliability: applies 12s fetch abort timeout before optional SMTP fallback.
