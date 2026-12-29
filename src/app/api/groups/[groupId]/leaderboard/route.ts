import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { getGroupDashboardData } from "@/lib/services/group-service";
import { handleApiError } from "@/lib/api-error";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ groupId: string }> }
) {
  try {
    const session = await requireSession();
    const { groupId } = await context.params;
    const sortBy = req.nextUrl.searchParams.get("sortBy") || "savings";

    const data = await getGroupDashboardData(groupId, session.userId);

    const ranked = [...data.members].sort((a, b) => {
      if (sortBy === "completed") {
        if (b.completedCount !== a.completedCount) {
          return b.completedCount - a.completedCount;
        }
        return b.totalSaved - a.totalSaved;
      }
      if (sortBy === "percentage") {
        if (b.completionPercentage !== a.completionPercentage) {
          return b.completionPercentage - a.completionPercentage;
        }
        return b.totalSaved - a.totalSaved;
      }
      if (b.totalSaved !== a.totalSaved) {
        return b.totalSaved - a.totalSaved;
      }
      return b.completedCount - a.completedCount;
    });

    return NextResponse.json({
      group: data.group,
      stats: data.stats,
      sortBy,
      leaderboard: ranked.map((m, idx) => ({
        rank: idx + 1,
        ...m,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
