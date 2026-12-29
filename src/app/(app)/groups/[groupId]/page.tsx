import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getGroupDashboardData } from "@/lib/services/group-service";
import { GroupDashboardClient } from "@/components/group-dashboard-client";
import { HttpError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { groupId } = await params;

  try {
    const data = await getGroupDashboardData(groupId, session.userId);
    return (
      <GroupDashboardClient
        initialData={data}
        currentUserId={session.userId}
      />
    );
  } catch (err) {
    if (err instanceof HttpError && (err.status === 400 || err.status === 404)) {
      notFound();
    }
    throw err;
  }
}
