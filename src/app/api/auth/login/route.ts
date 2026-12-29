import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { loginSchema } from "@/lib/validators";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw new HttpError(
        429,
        `Too many login attempts. Please try again in ${limit.retryAfterSeconds}s.`
      );
    }

    const body = await req.json();
    const parsed = loginSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: parsed.email }).select("+passwordHash");
    if (!user) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const token = await createSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      profileImage: user.profileImage || "",
    });

    const res = NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        profileImage: user.profileImage || "",
        createdAt: user.createdAt,
      },
    });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
