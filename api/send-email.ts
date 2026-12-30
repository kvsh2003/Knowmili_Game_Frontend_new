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
    <div style="margin: 0; padding: 36px 16px; background-color: #FAF9F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #E5E5E0; border-radius: 28px; overflow: hidden; box-shadow: 0 12px 32px rgba(17,17,17,0.06);">
        <div style="height: 6px; background-color: #111111;"></div>
        <div style="padding: 36px 32px;">
          <div style="display: inline-block; background-color: #F4F1E8; color: #111111; font-weight: 800; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; padding: 6px 14px; border-radius: 999px; margin-bottom: 20px;">
            Knowmili Verification
          </div>
          <h1 style="margin: 0 0 10px; color: #111111; font-size: 26px; font-weight: 900; letter-spacing: -0.02em;">
            Hi ${displayName || 'Learner'},
          </h1>
          <p style="margin: 0 0 24px; color: #525252; font-size: 14px; line-height: 1.65;">
            Welcome to <strong style="color: #111111;">Knowmili</strong>! Enter the 6-digit verification code below to confirm your email address:
          </p>
          <div style="background-color: #111111; border-radius: 20px; padding: 24px 16px; text-align: center; margin-bottom: 24px;">
            <div style="color: #A3A3A3; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 8px;">
              Your Verification Code
            </div>
            <div style="color: #FFFFFF; font-size: 36px; font-weight: 900; letter-spacing: 10px; font-family: 'Courier New', Courier, monospace;">
              ${code}
            </div>
          </div>
          <div style="background-color: #F4F1E8; border-radius: 14px; padding: 12px 16px; margin-bottom: 22px;">
            <p style="margin: 0; color: #111111; font-size: 12px; line-height: 1.5;">
              This code expires in <strong>10 minutes</strong>. If you didn&apos;t request this, you can safely ignore this email.
            </p>
          </div>
          <p style="margin: 0; color: #737373; font-size: 11px; text-align: center; border-top: 1px solid #F0EFEA; padding-top: 16px;">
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
