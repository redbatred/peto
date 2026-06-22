import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/config/env';
import { emailMessages } from './emailMessages';
import type { SupportedLocale } from './locale';

/**
 * Brand assets. Served from the public landing (nginx) so they resolve in every
 * email client without coupling to the Node /uploads dir. Swap these URLs to
 * rebrand; every transactional email re-derives from them.
 */
const ASSET_BASE = 'https://petoo.duckdns.org/assets';
/** Light-mode wordmark (dark "Peto" text) shown on a white band. */
const LOGO_URL = `${ASSET_BASE}/logo.png`;
/** Warm hero banner that gives onboarding emails a personalized feel. */
const HERO_URL = `${ASSET_BASE}/hero.png`;
/** Small square mark used as a compact favicon-style accent in the footer. */
const MARK_URL = `${ASSET_BASE}/mark.png`;

/**
 * Public site origin. Email CTAs MUST be https:// links: email clients (Gmail,
 * Outlook, Apple Mail) strip or refuse to open custom-scheme links like
 * `peto://`, so those buttons silently do nothing. An https link to `/open`
 * opens the app via Universal/App Links (once configured) or, as a fallback,
 * loads a tiny page that bounces into the app's `peto://` scheme.
 */
const SITE = 'https://petoo.duckdns.org';

/** Build an https deep link that opens the app at `path` (e.g. "verify-email"). */
export function appLink(path: string): string {
  const p = path.replace(/^\/+/, '');
  return p ? `${SITE}/open?to=${encodeURIComponent(p)}` : `${SITE}/open`;
}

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

// ── Email template ────────────────────────────────────────────────────────────
//
// Premium, on-brand transactional layout:
//  - table-based for maximum client compatibility (Outlook, Gmail, Apple Mail)
//  - all styles inline (many clients drop <style>)
//  - navy + teal brand palette (docs/brand.md)
//  - light-mode wordmark on white, optional warm hero banner, soft footer
//  - https CTA that deep-links into the app (see appLink)
//  - graceful fallback when images are blocked (alt text)
//  Both the code email and the generic info email render through wrapEmail so the
//  brand chrome lives in exactly one place.

const AMP = String.fromCharCode(38) + 'amp;'; // &
const LT = String.fromCharCode(38) + 'lt;'; // <
const GT = String.fromCharCode(38) + 'gt;'; // >
const QUOT = String.fromCharCode(38) + 'quot;'; // "

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, AMP)
    .replace(/</g, LT)
    .replace(/>/g, GT)
    .replace(/"/g, QUOT);
}

/** A teal CTA button row. */
function ctaRow(label: string, url: string): string {
  return `<tr><td align="center" style="padding:8px 24px 0">
          <a href="${escapeHtml(url)}" style="display:inline-block;background:#16B3A6;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 36px;border-radius:12px;letter-spacing:.2px">${escapeHtml(label)}</a>
        </td></tr>`;
}

/**
 * Wraps inner table rows in the shared brand chrome (logo band, optional hero,
 * footer, tagline). `inner` is a string of <tr>...</tr> rows.
 */
function wrapEmail(p: {
  locale: SupportedLocale;
  title: string;
  preheader: string;
  hero: boolean;
  inner: string;
}): string {
  const m = emailMessages(p.locale);
  const heroRow = p.hero
    ? `<tr><td align="center" style="padding:0;font-size:0;line-height:0">
          <img src="${HERO_URL}" alt="Peto: everything your pet needs, all in one place" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;outline:none" />
        </td></tr>`
    : '';
  return `<!doctype html><html lang="${p.locale}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="support-color-scheme" content="light only">
<title>${escapeHtml(p.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f8;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">
    ${escapeHtml(p.preheader)}&#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;box-shadow:0 6px 30px rgba(13,27,42,.08)">
        <tr><td style="background:#ffffff;padding:24px 24px 20px;text-align:center">
          <img src="${LOGO_URL}" alt="Peto" width="132" style="display:inline-block;border:0;outline:none;text-decoration:none;width:132px;height:auto" />
        </td></tr>
        ${heroRow}
        ${p.inner}
        <tr><td style="padding:28px 40px 0">
          <div style="height:1px;background:#eceff3;line-height:1px;font-size:1px">&nbsp;</div>
        </td></tr>
        <tr><td style="padding:20px 40px 36px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td width="34" valign="top" style="padding-right:12px">
                <img src="${MARK_URL}" alt="" width="26" height="26" style="display:block;border:0;outline:none;width:26px;height:26px;border-radius:7px" />
              </td>
              <td valign="middle">
                <p style="margin:0;font-size:13px;font-weight:600;color:#0D1B2A">Peto</p>
                <p style="margin:2px 0 0;font-size:12px;line-height:1.5;color:#94a3b8">
                  ${escapeHtml(m.footerWhy)}<br/>
                  ${escapeHtml(m.footerAutomated)} &middot; firmatgroup.com
                </p>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
        <tr><td align="center" style="padding:18px 24px 0">
          <p style="margin:0;font-size:12px;color:#9aa6b6;letter-spacing:.3px">${escapeHtml(m.tagline)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

interface CodeEmailOptions {
  /** Locale for the shared chrome (CTA, footer, tagline) and the <html lang>. */
  locale: SupportedLocale;
  heading: string;
  intro: string;
  code: string;
  expiry: string;
  ignore: string;
  /** Deep link or URL the CTA points to (defaults to the app deep link). */
  ctaUrl?: string;
}

export function renderCodeEmail(opts: CodeEmailOptions): { text: string; html: string } {
  const { locale, heading, intro, code, expiry, ignore, ctaUrl } = opts;
  const m = emailMessages(locale);

  // Render the raw code and let CSS letter-spacing create the gaps. Injecting
  // literal spaces between digits doubled the width and let it wrap onto two
  // lines on phones; `white-space:nowrap` on the code box keeps it on one line.
  const codeHtml = escapeHtml(code);

  const inner = `
        <tr><td style="padding:32px 40px 12px;color:#0D1B2A">
          <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;letter-spacing:-.2px;line-height:1.25">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#475569">${escapeHtml(intro)}</p>
        </td></tr>
        <tr><td style="padding:0 32px 8px">
          <div style="font-family:'SF Mono',SFMono-Regular,ui-monospace,Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;text-indent:8px;white-space:nowrap;color:#0D1B2A;background:#E6F7F4;border:1px solid #cdeeec;border-radius:14px;text-align:center;padding:20px 8px">${codeHtml}</div>
          <p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#64748b;text-align:center">${escapeHtml(expiry)}</p>
        </td></tr>
        ${ctaRow(m.cta, ctaUrl ?? appLink(''))}
        <tr><td style="padding:24px 40px 0">
          <p style="margin:0;font-size:13px;line-height:1.55;color:#94a3b8">${escapeHtml(ignore)}</p>
        </td></tr>`;

  const text =
    `${heading}\n\n${intro}\n\n${code}\n\n${expiry}\n${ignore}\n\n` +
    `${m.signOff}\n\n${m.textAutomated}`;

  const html = wrapEmail({ locale, title: heading, preheader: intro, hero: true, inner });
  return { text, html };
}

/** A label/value row shown in an info email's details card. */
export interface EmailDetailRow {
  label: string;
  value: string;
}

interface InfoEmailOptions {
  locale: SupportedLocale;
  heading: string;
  intro: string;
  /** Optional label/value rows shown in a bordered details card. */
  rows?: EmailDetailRow[];
  ctaLabel?: string;
  ctaUrl?: string;
  /** Muted note under the content (e.g. a security line). */
  note?: string;
  /** Show the warm hero banner (default off for terse updates). */
  hero?: boolean;
}

/** Generic transactional email: heading, intro, optional details + CTA + note. */
export function renderInfoEmail(opts: InfoEmailOptions): { text: string; html: string } {
  const { locale, heading, intro, rows = [], ctaLabel, ctaUrl, note, hero = false } = opts;
  const m = emailMessages(locale);

  const rowsHtml = rows.length
    ? `<tr><td style="padding:4px 32px 8px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7fafa;border:1px solid #e6eef0;border-radius:14px">
            ${rows
              .map((r, i) => {
                const top = i === 0 ? 16 : 10;
                const bottom = i === rows.length - 1 ? 16 : 10;
                return `<tr>
              <td style="padding:${top}px 18px ${bottom}px;font-size:13px;color:#64748b;white-space:nowrap;vertical-align:top">${escapeHtml(r.label)}</td>
              <td style="padding:${top}px 18px ${bottom}px 0;font-size:14px;color:#0D1B2A;font-weight:600;text-align:right;vertical-align:top">${escapeHtml(r.value)}</td>
            </tr>`;
              })
              .join('')}
          </table>
        </td></tr>`
    : '';

  const ctaHtml = ctaLabel ? ctaRow(ctaLabel, ctaUrl ?? appLink('')) : '';
  const noteHtml = note
    ? `<tr><td style="padding:22px 40px 0"><p style="margin:0;font-size:13px;line-height:1.55;color:#94a3b8">${escapeHtml(note)}</p></td></tr>`
    : '';

  const inner = `
        <tr><td style="padding:32px 40px ${rows.length ? '16px' : '8px'};color:#0D1B2A">
          <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;letter-spacing:-.2px;line-height:1.25">${escapeHtml(heading)}</h1>
          <p style="margin:0;font-size:15px;line-height:1.6;color:#475569">${escapeHtml(intro)}</p>
        </td></tr>
        ${rowsHtml}
        ${ctaHtml}
        ${noteHtml}`;

  const textRows = rows.map((r) => `${r.label}: ${r.value}`).join('\n');
  const text =
    `${heading}\n\n${intro}\n` +
    `${textRows ? '\n' + textRows + '\n' : ''}` +
    `${note ? '\n' + note + '\n' : ''}` +
    `\n${m.signOff}\n\n${m.textAutomated}`;

  const html = wrapEmail({ locale, title: heading, preheader: intro, hero, inner });
  return { text, html };
}

/** Options for the code emails: which language + which app screen. */
interface MailOptions {
  /** App language to render in (defaults to English). */
  locale?: SupportedLocale;
  /** In-app screen the CTA deep-links to (consumer vs business variants). */
  appPath?: string;
}

/** Sends an email-verification code in the recipient's app language. */
export function sendVerificationEmail(to: string, code: string, opts: MailOptions = {}): Promise<boolean> {
  const locale = opts.locale ?? 'en';
  const m = emailMessages(locale);
  const { text, html } = renderCodeEmail({
    locale,
    heading: m.verify.heading,
    intro: m.verify.intro,
    code,
    expiry: m.expiresIn.replace('{min}', '30'),
    ignore: m.verify.ignore,
    ctaUrl: appLink(opts.appPath ?? 'verify-email'),
  });
  return sendMail(to, m.verify.subject, text, html);
}

/** Sends a password-reset code email (consumer or business) in the app language. */
export function sendPasswordResetEmail(to: string, code: string, opts: MailOptions = {}): Promise<boolean> {
  const locale = opts.locale ?? 'en';
  const m = emailMessages(locale);
  const { text, html } = renderCodeEmail({
    locale,
    heading: m.reset.heading,
    intro: m.reset.intro,
    code,
    expiry: m.expiresIn.replace('{min}', '15'),
    ignore: m.reset.ignore,
    ctaUrl: appLink(opts.appPath ?? 'forgot-password'),
  });
  return sendMail(to, m.reset.subject, text, html);
}
