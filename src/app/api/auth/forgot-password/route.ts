import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User, PasswordResetToken } from "@/lib/models";
import { forgotPasswordSchema } from "@/lib/validators";
import { generateResetToken } from "@/lib/invite";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getAppBaseUrl } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw new HttpError(
        429,
        `Too many password reset requests. Please try again in ${limit.retryAfterSeconds}s.`
      );
    }

    const body = await req.json();
    const parsed = forgotPasswordSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: parsed.email }).select("_id email").lean();

    // Always return a generic success message to prevent email enumeration
    let devResetUrl: string | undefined;

    if (user) {
      await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null });

      const { raw, hash } = generateResetToken();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      await PasswordResetToken.create({
        userId: user._id,
        tokenHash: hash,
        expiresAt,
      });

      const resetUrl = `${getAppBaseUrl()}/reset-password?token=${raw}`;
      const mailResult = await sendPasswordResetEmail(user.email, resetUrl);

      if (!mailResult.sent && process.env.NODE_ENV !== "production") {
        devResetUrl = resetUrl;
      }
    }

    return NextResponse.json({
      message:
        "If an account exists for that email, a password reset link has been sent.",
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
