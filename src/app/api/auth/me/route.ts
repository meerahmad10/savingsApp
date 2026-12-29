import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import {
  createSessionToken,
  requireSession,
  setSessionCookie,
} from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validators";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function GET() {
  try {
    const session = await requireSession();
    await connectDB();

    const user = await User.findById(session.userId)
      .select("name email profileImage createdAt")
      .lean();

    if (!user) {
      throw new HttpError(404, "User account not found.");
    }

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        profileImage: user.profileImage || "",
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = updateProfileSchema.parse(body);

    await connectDB();

    const user = await User.findByIdAndUpdate(
      session.userId,
      {
        $set: {
          name: parsed.name,
          ...(parsed.profileImage !== undefined
            ? { profileImage: parsed.profileImage }
            : {}),
        },
      },
      { new: true, runValidators: true }
    )
      .select("name email profileImage createdAt")
      .lean();

    if (!user) {
      throw new HttpError(404, "User account not found.");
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
