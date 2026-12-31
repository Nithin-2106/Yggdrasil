// Sends one-time codes and monthly backups through Brevo's transactional email API.
//
// Needs BREVO_API_KEY and MAIL_FROM (a sender address verified in Brevo).
// Off Vercel (local development) without a key, the code is printed to the
// server console instead, so sign-up can be tried without sending mail.

export class EmailNotConfigured extends Error {}
// The email service refused or couldn't be reached.
export class EmailSendFailed extends Error {}

type Purpose = 'signup' | 'reset' | 'email-change' | 'gate'

const COPY: Record<Purpose, { subject: string; heading: string; lead: string }> = {
  signup: {
    subject: 'Your Yggdrasil sign-up code',
    heading: 'Confirm your email',
    lead: 'Enter this code to finish creating your Yggdrasil account.',
  },
  'email-change': {
    subject: 'Confirm your new Yggdrasil email',
    heading: 'Confirm your new email',
    lead: 'Enter this code to move your Yggdrasil account to this email address.',
  },
  // (says nothing of what it is for)
  gate: {
    subject: 'Your Yggdrasil code',
    heading: 'Your code',
    lead: 'Enter this code where you were asked for it.',
  },
  reset: {
    subject: 'Your Yggdrasil password reset code',
    heading: 'Reset your password',
    lead: 'Enter this code to choose a new password for your Yggdrasil account.',
  },
}

function html(code: string, purpose: Purpose, minutes: number): string {
  const c = COPY[purpose]
  return `<!doctype html><html><body style="margin:0;padding:0;background:#070d1b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#070d1b;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#0e1a2e;border:1px solid #3a3220;border-radius:14px;">
<tr><td style="padding:30px 28px 8px;text-align:center;font-family:Georgia,'Times New Roman',serif;">
<div style="color:#c9a84c;font-size:13px;letter-spacing:4px;">ᛁᚷᚷᛞᚱᚨᛊᛁᛚ</div>
<h1 style="margin:14px 0 6px;color:#f3dc95;font-size:22px;font-weight:600;letter-spacing:1px;">${c.heading}</h1>
<p style="margin:0;color:#b8c4d6;font-size:15px;line-height:1.55;font-family:Arial,Helvetica,sans-serif;">${c.lead}</p>
</td></tr>
<tr><td align="center" style="padding:22px 28px;">
<div style="display:inline-block;padding:14px 22px;border-radius:10px;background:#070d1b;border:1px solid #c9a84c;color:#fff1c2;font:600 32px/1 'Courier New',monospace;letter-spacing:10px;">${code}</div>
</td></tr>
<tr><td style="padding:0 28px 28px;text-align:center;font-family:Arial,Helvetica,sans-serif;color:#8796ab;font-size:13px;line-height:1.55;">
The code expires in ${minutes} minutes. If you didn’t ask for it, you can ignore this email; nothing changes without the code.
</td></tr>
</table>
</td></tr></table></body></html>`
}

function text(code: string, purpose: Purpose, minutes: number): string {
  const c = COPY[purpose]
  return `${c.heading}\n\n${c.lead}\n\n${code}\n\nThe code expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.`
}

interface Mail {
  subject: string
  htmlContent: string
  textContent: string
  attachment?: { name: string; content: string }[]
}

async function send(to: string, mail: Mail, devNote: string): Promise<void> {
  const key = process.env.BREVO_API_KEY
  const from = process.env.MAIL_FROM
  if (!key || !from) {
    if (!process.env.VERCEL) {
      console.info(devNote)
      return
    }
    throw new EmailNotConfigured('Email sending is not configured')
  }
  let res: Response
  try {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: from, name: process.env.MAIL_FROM_NAME || 'Yggdrasil' }, to: [{ email: to }], ...mail }),
      signal: AbortSignal.timeout(mail.attachment ? 25_000 : 10_000),
    })
  } catch (err) {
    throw new EmailSendFailed(`Brevo unreachable: ${(err as Error)?.message || err}`)
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new EmailSendFailed(`Brevo ${res.status}: ${detail.slice(0, 200)}`)
  }
}

export function sendCodeEmail(to: string, code: string, purpose: Purpose, minutes: number): Promise<void> {
  return send(to, { subject: COPY[purpose].subject, htmlContent: html(code, purpose, minutes), textContent: text(code, purpose, minutes) }, `[email:${purpose}] code for ${to}: ${code}`)
}

// Mail services turn big messages away; a bigger file stays in the app only
const MAX_ATTACHED = 7 * 1024 * 1024

/** The month's backup as a file. A .txt, as Brevo doesn't pass .json on; the app reads either. */
export function sendBackupEmail(to: string, file: string, at: Date, titles: number): Promise<void> {
  const day = at.toISOString().slice(0, 10)
  const fits = Buffer.byteLength(file) <= MAX_ATTACHED
  const lines = [
    `Your lists on ${day}: ${titles.toLocaleString('en')} ${titles === 1 ? 'title' : 'titles'}, with your ratings, reviews, Top 10s, smart lists and history.`,
    fits ? 'Keep the attached file somewhere safe. To bring it back, open Account, then Import, and choose the file.'
      : 'The file is too big to email now. Download it from Account, then Backups.',
    'It holds your private reviews and ratings, so don’t pass it on. You can turn these emails off on the same page.',
  ]
  return send(to, {
    subject: `Your Yggdrasil backup, ${day}`,
    textContent: lines.join('\n\n'),
    htmlContent: `<!doctype html><html><body style="margin:0;padding:32px 12px;background:#070d1b;"><div style="max-width:460px;margin:0 auto;padding:28px;background:#0e1a2e;border:1px solid #3a3220;border-radius:14px;color:#d5deea;font:15px/1.6 Arial,Helvetica,sans-serif;"><h1 style="margin:0 0 12px;color:#f3dc95;font:600 22px Georgia,'Times New Roman',serif;">Your monthly backup</h1>${lines.map(l => `<p style="margin:0 0 12px;">${l.replace('&', '&amp;')}</p>`).join('')}</div></body></html>`,
    ...(fits ? { attachment: [{ name: `yggdrasil-backup-${day}.txt`, content: Buffer.from(file).toString('base64') }] } : {}),
  }, `[email:backup] ${titles} titles for ${to}`)
}
