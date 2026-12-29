import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { AuditLog } from "@/lib/models";
import { requireSession } from "@/lib/auth";
import { requireGroupMembership } from "@/lib/services/group-service";
import { isValidObjectId } from "@/lib/utils";
import { handleApiError, HttpError } from "@/lib/api-error";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const groupId = sp.get("groupId");
    const limit = Math.min(50, Math.max(5, Number.parseInt(sp.get("limit") || "20", 10) || 20));

    const filter: Record<string, unknown> = {};
    if (groupId) {
      if (!isValidObjectId(groupId)) {
        throw new HttpError(400, "Invalid group ID.");
      }
      await requireGroupMembership(groupId, session.userId);
      filter.groupId = new mongoose.Types.ObjectId(groupId);
    } else {
      filter.userId = new mongoose.Types.ObjectId(session.userId);
    }

    const logs = await AuditLog.find(filter)
      .populate("userId", "name email")
      .populate("groupId", "name")
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({
      logs: logs.map((l) => {
        const user = l.userId as unknown as { name?: string } | null;
        const group = l.groupId as unknown as { name?: string } | null;
        return {
          id: l._id.toString(),
          action: l.action,
          number: l.number ?? null,
          amount: l.amount ?? null,
          details: l.details ?? "",
          userName: user?.name ?? "Member",
          groupName: group?.name ?? "",
          timestamp: l.timestamp.toISOString(),
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
