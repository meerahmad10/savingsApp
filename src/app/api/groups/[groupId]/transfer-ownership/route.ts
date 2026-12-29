import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Group, GroupMembership, AuditLog } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { requireGroupMembership } from "@/lib/services/group-service";
import { transferOwnershipSchema } from "@/lib/validators";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    await requireGroupMembership(groupId, session.userId);

    const body = await req.json();
    const parsed = transferOwnershipSchema.parse(body);

    if (parsed.newOwnerId === session.userId) {
      throw new HttpError(400, "You are already the owner of this group.");
    }

    await connectDB();

    const groupObjId = new mongoose.Types.ObjectId(groupId);
    const group = await Group.findById(groupObjId);
    if (!group) {
      throw new HttpError(404, "Group not found.");
    }

    if (group.ownerId.toString() !== session.userId) {
      throw new HttpError(403, "Only the current group owner can transfer ownership.");
    }

    const newOwnerObjId = new mongoose.Types.ObjectId(parsed.newOwnerId);
    const targetMembership = await GroupMembership.findOne({
      groupId: groupObjId,
      userId: newOwnerObjId,
    });

    if (!targetMembership) {
      throw new HttpError(404, "Selected user is not a member of this group.");
    }

    group.ownerId = newOwnerObjId;
    await group.save();

    await Promise.all([
      GroupMembership.updateOne(
        { groupId: groupObjId, userId: newOwnerObjId },
        { $set: { role: "admin" } }
      ),
      GroupMembership.updateOne(
        { groupId: groupObjId, userId: new mongoose.Types.ObjectId(session.userId) },
        { $set: { role: "member" } }
      ),
      AuditLog.create({
        userId: new mongoose.Types.ObjectId(session.userId),
        groupId: groupObjId,
        action: "OWNERSHIP_TRANSFERRED",
        details: `Transferred group ownership to ${parsed.newOwnerId}`,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      newOwnerId: parsed.newOwnerId,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
