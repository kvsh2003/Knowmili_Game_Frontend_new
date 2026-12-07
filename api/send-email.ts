import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { to, displayName, code } = (req.body ?? {}) as {
    to?: string;
    displayName?: string;
    code?: string;
  };

  if (!to || !code) {
    return res.status(400).json({ error: 'Missing recipient email or verification code' });
  }

  const user = process.env.GOOGLE_GMAIL || 'knowmiligames@gmail.com';
  const pass = process.env.GOOGLE_PASSWORD || '';

  if (!pass) {
    return res.status(500).json({ error: 'GOOGLE_PASSWORD is not configured in Vercel' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const html = `
    <div style="margin: 0; padding: 32px 16px; background-color: #F6FDE8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 2px solid #000000; border-radius: 24px; overflow: hidden;">
        <div style="height: 8px; background-color: #ADFF2F;"></div>
        <div style="padding: 32px 28px;">
          <div style="display: inline-block; background-color: #ADFF2F; color: #000000; font-weight: 800; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 14px; border-radius: 999px; margin-bottom: 18px;">
            ✦ Knowmili Verification
          </div>
          <h1 style="margin: 0 0 10px; color: #000000; font-size: 24px; font-weight: 900;">
            Hi ${displayName || 'Learner'},
          </h1>
          <p style="margin: 0 0 24px; color: #404040; font-size: 14px; line-height: 1.65;">
            Welcome to <strong style="color: #000000;">Knowmili</strong>! Enter the 6-digit verification code below to confirm your email address:
          </p>
          <div style="background-color: #000000; border-radius: 16px; padding: 22px 16px; text-align: center; margin-bottom: 24px;">
            <div style="color: #ADFF2F; font-size: 36px; font-weight: 900; letter-spacing: 10px; font-family: 'Courier New', Courier, monospace;">
              ${code}
            </div>
          </div>
          <p style="margin: 0; color: #737373; font-size: 11px; text-align: center;">
            © ${new Date().getFullYear()} KNOWMILI • JLPT, JFT-Basic &amp; SSW Learning Platform
          </p>
        </div>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Knowmili" <${user}>`,
      to,
      subject: 'Verify your Knowmili account',
      html,
    });
    return res.status(200).json({ sent: true, messageId: info.messageId });
  } catch (error) {
    return res.status(500).json({ error: (error as Error).message });
  }
}
