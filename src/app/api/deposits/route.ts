import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import {
  GroupMembership,
  SavingsChallenge,
  DepositTransaction,
  AuditLog,
} from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { depositSchema } from "@/lib/validators";
import { requireGroupMembership } from "@/lib/services/group-service";
import { CHALLENGE_DAYS, CHALLENGE_TOTAL_PKR, isValidObjectId } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const groupId = sp.get("groupId");
    const status = sp.get("status");
    const numberParam = sp.get("number");
    const scope = sp.get("scope"); // "me" (default) or "group"
    const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
    const limit = Math.min(
      50,
      Math.max(5, Number.parseInt(sp.get("limit") || "15", 10) || 15)
    );

    const filter: Record<string, unknown> = {};

    if (groupId) {
      if (!isValidObjectId(groupId)) {
        throw new HttpError(400, "Invalid group ID.");
      }
      await requireGroupMembership(groupId, session.userId);
      filter.groupId = new mongoose.Types.ObjectId(groupId);
      if (scope !== "group") {
        filter.userId = new mongoose.Types.ObjectId(session.userId);
      }
    } else {
      filter.userId = new mongoose.Types.ObjectId(session.userId);
    }

    if (status === "completed" || status === "reversed") {
      filter.status = status;
    }

    if (numberParam) {
      const parsedNum = Number.parseInt(numberParam, 10);
      if (!Number.isNaN(parsedNum) && parsedNum >= 1 && parsedNum <= 365) {
        filter.number = parsedNum;
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      DepositTransaction.find(filter)
        .populate("userId", "name email profileImage")
        .populate("groupId", "name")
        .sort({ depositedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      DepositTransaction.countDocuments(filter),
    ]);

    return NextResponse.json({
      items: items.map((tx) => {
        const user = tx.userId as unknown as {
          _id: mongoose.Types.ObjectId;
          name: string;
          email: string;
          profileImage?: string;
        } | null;
        const group = tx.groupId as unknown as {
          _id: mongoose.Types.ObjectId;
          name: string;
        } | null;
        return {
          id: tx._id.toString(),
          number: tx.number,
          amount: tx.amount,
          note: tx.note ?? "",
          status: tx.status,
          depositedAt: tx.depositedAt.toISOString(),
          reversedAt: tx.reversedAt ? tx.reversedAt.toISOString() : null,
          userId: user?._id?.toString() ?? "",
          userName: user?.name ?? "Unknown",
          userImage: user?.profileImage ?? "",
          groupId: group?._id?.toString() ?? "",
          groupName: group?.name ?? "Group",
          canReverse:
            tx.status === "completed" &&
            user?._id?.toString() === session.userId,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = depositSchema.parse({
      ...body,
      number: Number(body?.number),
    });

    await requireGroupMembership(parsed.groupId, session.userId);
    await connectDB();

    const groupObjId = new mongoose.Types.ObjectId(parsed.groupId);
    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const depositNumber = parsed.number;
    const depositAmount = parsed.number; // Rs. 1 = 1, Rs. 365 = 365

    // Ensure the user's challenge exists before entering transaction
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + CHALLENGE_DAYS);

    await SavingsChallenge.findOneAndUpdate(
      { groupId: groupObjId, userId: userObjId },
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

    const mongoSession = await mongoose.startSession();
    let resultPayload: {
      transactionId: string;
      challengeId: string;
      number: number;
      amount: number;
      depositedAt: string;
      totalSaved: number;
      completedCount: number;
      status: string;
    } | null = null;

    try {
      await mongoSession.withTransaction(async () => {
        const now = new Date();

        // Atomic guard: only succeeds if this number is NOT already in completedNumbers
        const updatedChallenge = await SavingsChallenge.findOneAndUpdate(
          {
            groupId: groupObjId,
            userId: userObjId,
            completedNumbers: { $ne: depositNumber },
          },
          {
            $addToSet: { completedNumbers: depositNumber },
            $inc: { totalSaved: depositAmount, completedCount: 1 },
            $set: { lastDepositAt: now },
          },
          { new: true, session: mongoSession }
        );

        if (!updatedChallenge) {
          throw new HttpError(
            409,
            `Number ${depositNumber} has already been completed in this challenge.`
          );
        }

        // Mark challenge completed once all 365 numbers are done
        if (
          updatedChallenge.completedCount >= CHALLENGE_DAYS &&
          updatedChallenge.status !== "completed"
        ) {
          updatedChallenge.status = "completed";
          await updatedChallenge.save({ session: mongoSession });
        }

        const [tx] = await DepositTransaction.create(
          [
            {
              userId: userObjId,
              groupId: groupObjId,
              challengeId: updatedChallenge._id,
              number: depositNumber,
              amount: depositAmount,
              note: parsed.note,
              depositedAt: now,
              status: "completed",
            },
          ],
          { session: mongoSession }
        );

        await AuditLog.create(
          [
            {
              userId: userObjId,
              groupId: groupObjId,
              challengeId: updatedChallenge._id,
              action: "DEPOSIT_RECORDED",
              number: depositNumber,
              amount: depositAmount,
              details: parsed.note
                ? `Deposited Rs. ${depositAmount} (${parsed.note})`
                : `Deposited Rs. ${depositAmount}`,
              timestamp: now,
            },
          ],
          { session: mongoSession }
        );

        resultPayload = {
          transactionId: tx._id.toString(),
          challengeId: updatedChallenge._id.toString(),
          number: depositNumber,
          amount: depositAmount,
          depositedAt: now.toISOString(),
          totalSaved: updatedChallenge.totalSaved,
          completedCount: updatedChallenge.completedCount,
          status: updatedChallenge.status,
        };
      });
    } finally {
      await mongoSession.endSession();
    }

    // Re-check membership hasn't been revoked mid-flight (defense in depth)
    const stillMember = await GroupMembership.exists({
      groupId: groupObjId,
      userId: userObjId,
    });
    if (!stillMember) {
      throw new HttpError(403, "Membership check failed.");
    }

    return NextResponse.json(
      {
        message: `Deposit of Rs. ${depositAmount} recorded successfully!`,
        deposit: resultPayload,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
