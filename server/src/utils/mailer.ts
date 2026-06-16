import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/config/env';

/**
 * Transactional email. Uses SMTP when configured (env.SMTP_HOST); otherwise mail
 * is NOT sent: in development the body is logged so flows stay usable without a
 * provider, while in production we log only a warning (never the contents) so a
 * misconfiguration can't leak codes to the server log.
 */
let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST) return null;
  if (!transporter) {
    // A loopback relay (our own Postfix on 127.0.0.1) presents a self-signed
    // cert. The connection never leaves the machine, so cert verification adds
    // no security but would reject the handshake; relax it for local hosts only.
    const isLoopback = ['127.0.0.1', 'localhost', '::1'].includes(env.SMTP_HOST);
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465, // 465 = implicit TLS; 587 = STARTTLS
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      ...(isLoopback ? { tls: { rejectUnauthorized: false } } : {}),
    });
  }
  return transporter;
}

/** Sends an email. Returns true if it was actually dispatched via SMTP. */
export async function sendMail(
  to: string,
  subject: string,
  text: string,
  html?: string,
): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    if (env.NODE_ENV === 'production') {
      // eslint-disable-next-line no-console
      console.warn(`[mail] SMTP not configured; email to ${to} NOT sent (subject: ${subject})`);
    } else {
      // eslint-disable-next-line no-console
      console.log(`[mail:dev] to=${to} | ${subject}\n${text}`);
    }
    return false;
  }
  try {
    await t.sendMail({ from: env.SMTP_FROM, to, subject, text, html });
    return true;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[mail] failed to send to ${to}:`, err);
    return false;
  }
}

/** Sends an email-verification code. */
export function sendVerificationEmail(to: string, code: string): Promise<boolean> {
  const subject = 'Confirm your Peto email';
  const text =
    `Your Peto email verification code is ${code}.\n\n` +
    `It expires in 30 minutes. If you didn't create a Peto account, you can ignore this email.`;
  const html =
    `<p>Your Peto email verification code is:</p>` +
    `<p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>` +
    `<p>It expires in 30 minutes. If you didn't create a Peto account, you can ignore this email.</p>`;
  return sendMail(to, subject, text, html);
}

/** Sends a password-reset code email (consumer or business). */
export function sendPasswordResetEmail(to: string, code: string): Promise<boolean> {
  const subject = 'Your Peto password reset code';
  const text =
    `Your Peto password reset code is ${code}.\n\n` +
    `It expires in 15 minutes. If you didn't request a reset, you can safely ignore this email.`;
  const html =
    `<p>Your Peto password reset code is:</p>` +
    `<p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>` +
    `<p>It expires in 15 minutes. If you didn't request a reset, you can safely ignore this email.</p>`;
  return sendMail(to, subject, text, html);
}
