import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import {
  DepositTransaction,
  SavingsChallenge,
  AuditLog,
} from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { reverseDepositSchema } from "@/lib/validators";
import { isValidObjectId } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ transactionId: string }> }
) {
  try {
    const session = await requireSession();
    const { transactionId } = await context.params;

    if (!isValidObjectId(transactionId)) {
      throw new HttpError(400, "Invalid transaction ID.");
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = reverseDepositSchema.parse(rawBody);

    await connectDB();

    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const txObjId = new mongoose.Types.ObjectId(transactionId);

    const mongoSession = await mongoose.startSession();
    let result: {
      transactionId: string;
      number: number;
      amount: number;
      reversedAt: string;
      totalSaved: number;
      completedCount: number;
    } | null = null;

    try {
      await mongoSession.withTransaction(async () => {
        const tx = await DepositTransaction.findById(txObjId).session(mongoSession);
        if (!tx) {
          throw new HttpError(404, "Deposit transaction not found.");
        }

        // STRICT OWNERSHIP CHECK: users can only reverse their own deposits
        if (tx.userId.toString() !== session.userId) {
          throw new HttpError(
            403,
            "You can only reverse your own deposit transactions."
          );
        }

        if (tx.status === "reversed") {
          throw new HttpError(409, "This deposit has already been reversed.");
        }

        const now = new Date();
        tx.status = "reversed";
        tx.reversedAt = now;
        await tx.save({ session: mongoSession });

        const challenge = await SavingsChallenge.findById(tx.challengeId).session(
          mongoSession
        );
        if (!challenge) {
          throw new HttpError(404, "Associated savings challenge not found.");
        }

        const remainingNumbers = challenge.completedNumbers.filter(
          (n) => n !== tx.number
        );
        const recalculatedTotal = remainingNumbers.reduce((s, n) => s + n, 0);

        const latestCompleted = await DepositTransaction.findOne({
          challengeId: challenge._id,
          status: "completed",
        })
          .sort({ depositedAt: -1 })
          .select("depositedAt")
          .session(mongoSession)
          .lean();

        challenge.completedNumbers = remainingNumbers;
        challenge.completedCount = remainingNumbers.length;
        challenge.totalSaved = recalculatedTotal;
        challenge.lastDepositAt = latestCompleted?.depositedAt ?? null;
        if (challenge.status === "completed" && remainingNumbers.length < 365) {
          challenge.status = "active";
        }
        await challenge.save({ session: mongoSession });

        await AuditLog.create(
          [
            {
              userId: userObjId,
              groupId: tx.groupId,
              challengeId: tx.challengeId,
              action: "DEPOSIT_REVERSED",
              number: tx.number,
              amount: tx.amount,
              details: `Reversed deposit #${tx.number} (Rs. ${tx.amount}): ${parsed.reason}`,
              timestamp: now,
            },
          ],
          { session: mongoSession }
        );

        result = {
          transactionId: tx._id.toString(),
          number: tx.number,
          amount: tx.amount,
          reversedAt: now.toISOString(),
          totalSaved: recalculatedTotal,
          completedCount: remainingNumbers.length,
        };
      });
    } finally {
      await mongoSession.endSession();
    }

    return NextResponse.json({
      message: "Deposit reversed and audit log updated.",
      reversal: result,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
