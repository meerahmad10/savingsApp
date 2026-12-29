import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getMemberChallengeDetail } from "@/lib/services/group-service";
import { IndividualChallengeClient } from "@/components/individual-challenge-client";
import { HttpError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export default async function MyChallengePage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { groupId } = await params;

  try {
    const data = await getMemberChallengeDetail(
      groupId,
      session.userId,
      session.userId
    );
    return <IndividualChallengeClient initialData={data} />;
  } catch (err) {
    if (err instanceof HttpError && (err.status === 400 || err.status === 404)) {
      notFound();
    }
    throw err;
  }
}
