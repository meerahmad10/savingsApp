import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Group, GroupMembership, AuditLog } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { requireGroupMembership } from "@/lib/services/group-service";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    await requireGroupMembership(groupId, session.userId);

    await connectDB();

    const groupObjId = new mongoose.Types.ObjectId(groupId);
    const userObjId = new mongoose.Types.ObjectId(session.userId);

    const group = await Group.findById(groupObjId).lean();
    if (!group) {
      throw new HttpError(404, "Group not found.");
    }

    const memberCount = await GroupMembership.countDocuments({ groupId: groupObjId });

    if (group.ownerId.toString() === session.userId && memberCount > 1) {
      throw new HttpError(
        400,
        "Please transfer group ownership to another member before leaving."
      );
    }

    await GroupMembership.findOneAndDelete({
      groupId: groupObjId,
      userId: userObjId,
    });

    await AuditLog.create({
      userId: userObjId,
      groupId: groupObjId,
      action: "MEMBER_LEFT",
      details: `${session.name} left "${group.name}"`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
