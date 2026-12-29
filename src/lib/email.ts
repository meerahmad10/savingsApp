import nodemailer from "nodemailer";

export interface SendResetEmailResult {
  sent: boolean;
  provider: "smtp" | "dev-console";
}

export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string
): Promise<SendResetEmailResult> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM || "Farewell Fund <no-reply@farewellfund.app>";

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[Farewell Fund Dev] Password reset link for ${to}: ${resetUrl}`);
    }
    return { sent: false, provider: "dev-console" };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: "Reset your Farewell Fund password",
    text: `You requested a password reset for Farewell Fund.\n\nOpen this link to choose a new password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #123225;">
        <h2 style="color: #163d2d;">Farewell Fund</h2>
        <p>You requested a password reset for your account.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #1a4d38; color: #ffffff; padding: 12px 22px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #556b60;">
          This link expires in 30 minutes. If you did not request this, you can safely ignore this email.
        </p>
      </div>
    `,
  });

  return { sent: true, provider: "smtp" };
}
