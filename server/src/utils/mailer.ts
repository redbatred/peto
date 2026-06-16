import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/config/env';

/** Logo shown at the top of transactional emails. Swap this URL to change it. */
const LOGO_URL = 'https://petoo.duckdns.org/assets/logo.png';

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

/**
 * Renders a transactional "here is your code" email as matched plain-text and
 * HTML parts. A consistent, identified layout (clear purpose + a footer that
 * says who sent it and why) raises trust and lowers the spam score versus a
 * bare one-liner.
 */
function renderCodeEmail(opts: {
  heading: string;
  intro: string;
  code: string;
  expiry: string;
  ignore: string;
}): { text: string; html: string } {
  const { heading, intro, code, expiry, ignore } = opts;
  const text =
    `${heading}\n\n${intro}\n\n${code}\n\n${expiry}\n${ignore}\n\n` +
    `— Peto\nThis is an automated message from Peto. Please do not reply.`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f4f6f8">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8">
    <tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
        <tr><td align="center" style="padding:28px 24px 4px"><img src="${LOGO_URL}" alt="Peto" width="150" style="display:block;border:0;outline:none;width:150px;height:auto" /></td></tr>
        <tr><td style="padding:12px 24px 8px;color:#0d1b2a">
          <h1 style="margin:0 0 12px;font-size:18px;font-weight:700">${heading}</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#33414f">${intro}</p>
          <div style="font-size:30px;font-weight:700;letter-spacing:6px;color:#0d1b2a;background:#eef6f6;border-radius:10px;text-align:center;padding:16px 0">${code}</div>
          <p style="margin:16px 0 0;font-size:13px;color:#67748a">${expiry}</p>
          <p style="margin:6px 0 0;font-size:13px;color:#67748a">${ignore}</p>
        </td></tr>
        <tr><td style="padding:20px 24px;border-top:1px solid #eceff3;color:#9aa6b6;font-size:12px;line-height:1.5">
          You received this email because this address was used to sign up or sign in to Peto.
          This is an automated message, please do not reply.<br/>Peto · firmatgroup.com
        </td></tr>
      </table>
    </td></tr>
  </table>
  </body></html>`;
  return { text, html };
}

/** Sends an email-verification code. */
export function sendVerificationEmail(to: string, code: string): Promise<boolean> {
  const { text, html } = renderCodeEmail({
    heading: 'Confirm your email',
    intro: 'Use the code below to confirm your email address on Peto.',
    code,
    expiry: 'This code expires in 30 minutes.',
    ignore: "If you didn't create a Peto account, you can safely ignore this email.",
  });
  return sendMail(to, 'Confirm your Peto email', text, html);
}

/** Sends a password-reset code email (consumer or business). */
export function sendPasswordResetEmail(to: string, code: string): Promise<boolean> {
  const { text, html } = renderCodeEmail({
    heading: 'Reset your password',
    intro: 'Use the code below to reset your Peto password.',
    code,
    expiry: 'This code expires in 15 minutes.',
    ignore: "If you didn't request a reset, you can safely ignore this email.",
  });
  return sendMail(to, 'Your Peto password reset code', text, html);
}
