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
    ? `${params.otp} is your SyncDoc verification code`
    : `${params.otp} is your SyncDoc password reset code`;

  const heading = isSignup ? 'Verify your SyncDoc account' : 'Reset your SyncDoc password';
  const intro = isSignup
    ? `Hi${params.recipientName ? ` ${params.recipientName}` : ''}, use the 6-digit verification code below to complete your SyncDoc sign up:`
    : 'We received a request to reset your SyncDoc password. Enter this 6-digit verification code to set a new password:';

  const text = `${heading}\n\n${intro}\n\nVerification Code: ${params.otp}\n\nThis code expires in 10 minutes. If you didn't request this, you can safely ignore this email.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <div style="font-size:16px;font-weight:700;color:#4f46e5;margin-bottom:12px;">SyncDoc</div>
    <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">${heading}</h2>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">${intro}</p>
    <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;padding:14px;text-align:center;margin-bottom:20px;">
      <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#1e293b;">${params.otp}</span>
    </div>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
      This code is valid for 10 minutes. If you did not request this, you can safely ignore this email.
    </p>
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
  const smtpFrom = process.env.SMTP_FROM?.trim() || `SyncDoc Support <${smtpUser}>`;

  // Option 1: Google Apps Script Web App Webhook (bypasses SMTP port blocks on cloud hosts)
  if (gasUrl) {
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    }
  }

  // Option 2: Gmail SMTP via Nodemailer + App Password
  if (!smtpUser || !smtpPass) {
    throw new Error('Email service is not configured (set GAS_MAILER_URL or SMTP_USER/SMTP_PASS).');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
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
