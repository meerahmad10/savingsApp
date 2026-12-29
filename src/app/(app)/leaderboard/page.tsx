"use client";

import * as React from "react";
import Link from "next/link";
import { Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPKR, getInitials } from "@/lib/utils";

type SortMode = "savings" | "completed" | "percentage";

interface GroupItem {
  id: string;
  name: string;
  memberCount: number;
}

interface RankRow {
  rank: number;
  userId: string;
  name: string;
  profileImage: string;
  totalSaved: number;
  completedCount: number;
  completionPercentage: number;
}

export default function LeaderboardPage() {
  const [groups, setGroups] = React.useState<GroupItem[]>([]);
  const [selectedGroupId, setSelectedGroupId] = React.useState<string>("");
  const [sortBy, setSortBy] = React.useState<SortMode>("savings");
  const [rows, setRows] = React.useState<RankRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/groups")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.groups || []) as GroupItem[];
        setGroups(list);
        if (list.length > 0) {
          setSelectedGroupId(list[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    if (!selectedGroupId) return;
    setLoading(true);
    fetch(`/api/groups/${selectedGroupId}/leaderboard?sortBy=${sortBy}`)
      .then((r) => r.json())
      .then((d) => setRows(d.leaderboard || []))
      .finally(() => setLoading(false));
  }, [selectedGroupId, sortBy]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-3xl font-bold tracking-tight">
            <Trophy className="h-7 w-7 text-amber-500" />
            Leaderboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare top savers across your farewell groups.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "savings", label: "Highest Savings" },
              { id: "completed", label: "Most Completed" },
              { id: "percentage", label: "Completion %" },
            ] as const
          ).map((opt) => (
            <Button
              key={opt.id}
              size="sm"
              variant={sortBy === opt.id ? "default" : "outline"}
              onClick={() => setSortBy(opt.id)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroupId(g.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedGroupId === g.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {g.name}
            </button>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Member Rankings</CardTitle>
          <CardDescription>
            Click a member to inspect their group-visible 365-day chart.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <p>You haven&apos;t joined any groups yet.</p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/groups/new">Create a Group</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((member) => (
                <Link
                  key={member.userId}
                  href={`/groups/${selectedGroupId}/members/${member.userId}`}
                  className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-background/50 p-4 transition-colors hover:bg-secondary/40 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 sm:w-60">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        member.rank === 1
                          ? "bg-amber-400 text-amber-950"
                          : member.rank === 2
                            ? "bg-slate-300 text-slate-900"
                            : member.rank === 3
                              ? "bg-orange-300 text-orange-950"
                              : "bg-muted text-muted-foreground"
                      }`}
                    >
                      #{member.rank}
                    </span>
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={member.profileImage} alt={member.name} />
                      <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{member.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.completedCount} / 365 numbers
                      </p>
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-bold">
                        {formatPKR(member.totalSaved)}
                      </span>
                      <span className="text-muted-foreground">
                        {member.completionPercentage}%
                      </span>
                    </div>
                    <Progress value={member.completionPercentage} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
