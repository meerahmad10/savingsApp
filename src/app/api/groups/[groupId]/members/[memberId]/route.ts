import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Group, GroupMembership, AuditLog } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { requireGroupMembership } from "@/lib/services/group-service";
import { isValidObjectId } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ groupId: string; memberId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId, memberId } = await context.params;

    if (!isValidObjectId(memberId)) {
      throw new HttpError(400, "Invalid member ID.");
    }

    const myMembership = await requireGroupMembership(groupId, session.userId);
    if (myMembership.role !== "admin") {
      throw new HttpError(403, "Only group administrators can remove members.");
    }

    await connectDB();

    const group = await Group.findById(groupId).lean();
    if (!group) {
      throw new HttpError(404, "Group not found.");
    }

    if (memberId === group.ownerId.toString()) {
      throw new HttpError(400, "Cannot remove the group owner. Transfer ownership first.");
    }

    if (memberId === session.userId) {
      throw new HttpError(400, "Use the Leave Group action to remove yourself.");
    }

    const deleted = await GroupMembership.findOneAndDelete({
      groupId: new mongoose.Types.ObjectId(groupId),
      userId: new mongoose.Types.ObjectId(memberId),
    });

    if (!deleted) {
      throw new HttpError(404, "Member not found in this group.");
    }

    await AuditLog.create({
      userId: new mongoose.Types.ObjectId(session.userId),
      groupId: new mongoose.Types.ObjectId(groupId),
      action: "MEMBER_REMOVED",
      details: `Removed member ${memberId} from group`,
    });

    return NextResponse.json({ ok: true, removedUserId: memberId });
  } catch (err) {
    return handleApiError(err);
  }
}
