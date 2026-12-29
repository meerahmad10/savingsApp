import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import {
  Group,
  GroupMembership,
  SavingsChallenge,
  Invitation,
  AuditLog,
} from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { createGroupSchema } from "@/lib/validators";
import { generateInviteCode } from "@/lib/invite";
import { getUserGroupsSummary } from "@/lib/services/group-service";
import { CHALLENGE_TOTAL_PKR } from "@/lib/utils";
import { handleApiError } from "@/lib/api-error";

export async function GET() {
  try {
    const session = await requireSession();
    const groups = await getUserGroupsSummary(session.userId);
    return NextResponse.json({ groups });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createGroupSchema.parse(body);

    await connectDB();

    // Generate a unique invite code with collision retry
    let inviteCode = generateInviteCode(8);
    for (let i = 0; i < 5; i += 1) {
      const exists = await Group.findOne({ inviteCode }).select("_id").lean();
      if (!exists) break;
      inviteCode = generateInviteCode(8);
    }

    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 365);

    const group = await Group.create({
      name: parsed.name,
      description: parsed.description,
      ownerId: userObjId,
      inviteCode,
    });

    await Promise.all([
      GroupMembership.create({
        groupId: group._id,
        userId: userObjId,
        role: "admin",
        joinedAt: new Date(),
      }),
      SavingsChallenge.create({
        groupId: group._id,
        userId: userObjId,
        targetAmount: CHALLENGE_TOTAL_PKR,
        startDate,
        endDate,
        completedNumbers: [],
        totalSaved: 0,
        completedCount: 0,
        status: "active",
      }),
      Invitation.create({
        groupId: group._id,
        code: inviteCode,
        createdBy: userObjId,
        isActive: true,
      }),
      AuditLog.create({
        userId: userObjId,
        groupId: group._id,
        action: "GROUP_CREATED",
        details: `Created group "${parsed.name}"`,
      }),
    ]);

    return NextResponse.json(
      {
        group: {
          id: group._id.toString(),
          name: group.name,
          description: group.description,
          ownerId: session.userId,
          inviteCode: group.inviteCode,
          createdAt: group.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
