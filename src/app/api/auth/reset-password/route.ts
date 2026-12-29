import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User, PasswordResetToken } from "@/lib/models";
import { resetPasswordSchema } from "@/lib/validators";
import { hashToken } from "@/lib/invite";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw new HttpError(
        429,
        `Too many attempts. Please try again in ${limit.retryAfterSeconds}s.`
      );
    }

    const body = await req.json();
    const parsed = resetPasswordSchema.parse(body);

    await connectDB();

    const tokenHash = hashToken(parsed.token);
    const tokenDoc = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!tokenDoc) {
      throw new HttpError(
        400,
        "This password reset link is invalid or has expired."
      );
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const updatedUser = await User.findByIdAndUpdate(tokenDoc.userId, {
      $set: { passwordHash },
    });

    if (!updatedUser) {
      throw new HttpError(404, "Account no longer exists.");
    }

    tokenDoc.usedAt = new Date();
    await tokenDoc.save();

    return NextResponse.json({
      message: "Your password has been updated. You can now log in.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
