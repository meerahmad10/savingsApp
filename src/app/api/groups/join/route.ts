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
import { joinGroupSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { CHALLENGE_TOTAL_PKR } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const ip = getClientIp(req);
    const limit = checkRateLimit(`join:${session.userId}:${ip}`, 15, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new HttpError(
        429,
        `Too many join attempts. Please try again in ${limit.retryAfterSeconds}s.`
      );
    }

    const body = await req.json();
    const parsed = joinGroupSchema.parse(body);

    await connectDB();

    const invitation = await Invitation.findOne({
      code: parsed.code,
      isActive: true,
    });

    let groupId: mongoose.Types.ObjectId | null = invitation?.groupId ?? null;

    if (invitation) {
      if (invitation.expiresAt && invitation.expiresAt < new Date()) {
        throw new HttpError(400, "This invitation code has expired.");
      }
      if (invitation.usedCount >= invitation.maxUses) {
        throw new HttpError(400, "This invitation code has reached its usage limit.");
      }
    } else {
      // Fallback check against active Group.inviteCode in case legacy record lacks Invitation doc
      const groupByCode = await Group.findOne({ inviteCode: parsed.code })
        .select("_id")
        .lean();
      if (!groupByCode) {
        throw new HttpError(404, "Invalid or inactive invitation code.");
      }
      groupId = groupByCode._id;
    }

    const group = await Group.findById(groupId).lean();
    if (!group) {
      throw new HttpError(404, "Group no longer exists.");
    }

    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const existingMembership = await GroupMembership.findOne({
      groupId: group._id,
      userId: userObjId,
    }).lean();

    if (existingMembership) {
      return NextResponse.json({
        alreadyMember: true,
        group: {
          id: group._id.toString(),
          name: group.name,
        },
        message: "You are already a member of this group.",
      });
    }

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 365);

    await GroupMembership.create({
      groupId: group._id,
      userId: userObjId,
      role: "member",
      joinedAt: new Date(),
    });

    await SavingsChallenge.findOneAndUpdate(
      { groupId: group._id, userId: userObjId },
      {
        $setOnInsert: {
          targetAmount: CHALLENGE_TOTAL_PKR,
          startDate,
          endDate,
          completedNumbers: [],
          totalSaved: 0,
          completedCount: 0,
          status: "active",
        },
      },
      { upsert: true, new: true }
    );

    if (invitation) {
      await Invitation.updateOne(
        { _id: invitation._id },
        { $inc: { usedCount: 1 } }
      );
    }

    await AuditLog.create({
      userId: userObjId,
      groupId: group._id,
      action: "MEMBER_JOINED",
      details: `${session.name} joined "${group.name}" via invitation code`,
    });

    return NextResponse.json(
      {
        alreadyMember: false,
        group: {
          id: group._id.toString(),
          name: group.name,
        },
        message: `Welcome to ${group.name}! Your 365-day chart is ready.`,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
