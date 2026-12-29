import Link from "next/link";
import {
  ArrowRight,
  KeyRound,
  PlusCircle,
  Users,
  Wallet,
  Sparkles,
  Grid3X3,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { getUserGroupsSummary } from "@/lib/services/group-service";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatPKR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;

  const groups = await getUserGroupsSummary(session.userId);
  const totalMySaved = groups.reduce((s, g) => s + g.mySaved, 0);
  const totalNumbersDone = groups.reduce((s, g) => s + g.myCompletedCount, 0);
  const totalGroupPool = groups.reduce((s, g) => s + g.totalGroupSaved, 0);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight">
            Assalam-o-Alaikum, {session.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your independent 365-day savings charts and compare with friends.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/groups/join">
              <KeyRound className="h-4 w-4" />
              Join Group
            </Link>
          </Button>
          <Button asChild>
            <Link href="/groups/new">
              <PlusCircle className="h-4 w-4" />
              Create Group
            </Link>
          </Button>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              My Total Saved
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-bold">
              {formatPKR(totalMySaved)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {totalNumbersDone} numbers completed across {groups.length} group
              {groups.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              Combined Group Pools
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-bold">
              {formatPKR(totalGroupPool)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Real-time MongoDB aggregation across your groups
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Active Challenges
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-bold">
              {groups.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Each challenge targets Rs. 66,795 over 365 days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Groups List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold tracking-tight">
            Your Savings Groups
          </h2>
        </div>

        {groups.length === 0 ? (
          <Card className="border-dashed py-12 text-center">
            <CardContent className="mx-auto max-w-md space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-100 text-forest-800 dark:bg-forest-900 dark:text-emerald-300">
                <Grid3X3 className="h-7 w-7" />
              </div>
              <h3 className="font-serif text-xl font-bold">
                Start your first farewell fund
              </h3>
              <p className="text-sm text-muted-foreground">
                Create a group like <strong>University Farewell 2027</strong> and
                share the invite code, or join a group your friends already made.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Button asChild>
                  <Link href="/groups/new">
                    <PlusCircle className="h-4 w-4" />
                    Create a Group
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/groups/join">
                    <KeyRound className="h-4 w-4" />
                    Join with Code
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {groups.map((group) => (
              <Card
                key={group.id}
                className="flex flex-col justify-between transition-shadow hover:shadow-md"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="font-serif text-xl">
                        {group.name}
                      </CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {group.description ||
                          "365-day group savings challenge (Rs. 1 to Rs. 365)."}
                      </CardDescription>
                    </div>
                    <Badge variant={group.role === "admin" ? "default" : "secondary"}>
                      {group.isOwner ? "Owner" : group.role}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/45 p-3.5 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Your Saved</p>
                      <p className="font-bold">{formatPKR(group.mySaved)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {group.myCompletedCount}/365 done
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Group Total</p>
                      <p className="font-bold">{formatPKR(group.totalGroupSaved)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {group.memberCount} member
                        {group.memberCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium">Your 365-day progress</span>
                      <span className="text-muted-foreground">
                        {group.myCompletionPercentage}%
                      </span>
                    </div>
                    <Progress value={group.myCompletionPercentage} />
                  </div>
                </CardContent>

                <CardFooter className="flex flex-wrap gap-2">
                  <Button asChild size="sm" className="flex-1">
                    <Link href={`/groups/${group.id}/challenge`}>
                      My 365 Grid
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link href={`/groups/${group.id}`}>Group Dashboard</Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
