import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Group, Invitation, AuditLog } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { requireGroupMembership } from "@/lib/services/group-service";
import { generateInviteCode } from "@/lib/invite";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const ip = getClientIp(req);
    const limit = checkRateLimit(`invite-rotate:${session.userId}:${ip}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new HttpError(429, "Too many invite rotations. Please wait a moment.");
    }

    const { groupId } = await context.params;
    const membership = await requireGroupMembership(groupId, session.userId);
    if (membership.role !== "admin") {
      throw new HttpError(403, "Only group administrators can regenerate invite codes.");
    }

    await connectDB();

    let newCode = generateInviteCode(8);
    for (let i = 0; i < 5; i += 1) {
      const exists = await Group.findOne({ inviteCode: newCode }).select("_id").lean();
      if (!exists) break;
      newCode = generateInviteCode(8);
    }

    const groupObjId = new mongoose.Types.ObjectId(groupId);
    await Invitation.updateMany(
      { groupId: groupObjId, isActive: true },
      { $set: { isActive: false } }
    );

    await Promise.all([
      Group.findByIdAndUpdate(groupObjId, { $set: { inviteCode: newCode } }),
      Invitation.create({
        groupId: groupObjId,
        code: newCode,
        createdBy: new mongoose.Types.ObjectId(session.userId),
        isActive: true,
      }),
      AuditLog.create({
        userId: new mongoose.Types.ObjectId(session.userId),
        groupId: groupObjId,
        action: "INVITE_ROTATED",
        details: `Generated a new invitation code`,
      }),
    ]);

    return NextResponse.json({ inviteCode: newCode });
  } catch (err) {
    return handleApiError(err);
  }
}
