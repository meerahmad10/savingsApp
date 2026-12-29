import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { getMemberChallengeDetail } from "@/lib/services/group-service";
import { handleApiError } from "@/lib/api-error";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    const requestedUserId = req.nextUrl.searchParams.get("userId");
    const targetUserId = requestedUserId || session.userId;

    const data = await getMemberChallengeDetail(
      groupId,
      targetUserId,
      session.userId
    );
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
