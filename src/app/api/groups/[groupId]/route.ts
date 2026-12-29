import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Group } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { updateGroupSchema } from "@/lib/validators";
import {
  getGroupDashboardData,
  requireGroupMembership,
} from "@/lib/services/group-service";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    const data = await getGroupDashboardData(groupId, session.userId);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    const membership = await requireGroupMembership(groupId, session.userId);

    if (membership.role !== "admin") {
      throw new HttpError(403, "Only group administrators can update group details.");
    }

    const body = await req.json();
    const parsed = updateGroupSchema.parse(body);

    await connectDB();

    const group = await Group.findByIdAndUpdate(
      groupId,
      { $set: parsed },
      { new: true, runValidators: true }
    ).lean();

    if (!group) {
      throw new HttpError(404, "Group not found.");
    }

    return NextResponse.json({
      group: {
        id: group._id.toString(),
        name: group.name,
        description: group.description,
        inviteCode: group.inviteCode,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
