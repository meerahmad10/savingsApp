"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Flame,
  History,
  RotateCcw,
  Target,
  Wallet,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SavingsGrid } from "@/components/savings-grid";
import {
  CHALLENGE_DAYS,
  formatDate,
  formatDateTime,
  formatPKR,
  getInitials,
} from "@/lib/utils";

export interface ChallengePayload {
  group: {
    id: string;
    name: string;
    inviteCode: string;
  };
  member: {
    userId: string;
    name: string;
    email: string;
    profileImage: string;
    role: string;
    joinedAt: string;
    isSelf: boolean;
  };
  challenge: {
    id: string;
    targetAmount: number;
    totalSaved: number;
    remainingAmount: number;
    completedNumbers: number[];
    reversedNumbers: number[];
    completedCount: number;
    remainingCount: number;
    completionPercentage: number;
    currentStreak: number;
    lastDepositAt: string | null;
    startDate: string;
    endDate: string;
    status: string;
  };
  recentTransactions: Array<{
    id: string;
    number: number;
    amount: number;
    note: string;
    status: "completed" | "reversed";
    depositedAt: string;
    reversedAt: string | null;
  }>;
}

export function IndividualChallengeClient({
  initialData,
}: {
  initialData: ChallengePayload;
}) {
  const [data, setData] = React.useState<ChallengePayload>(initialData);

  const reload = React.useCallback(async () => {
    const query = data.member.isSelf
      ? ""
      : `?userId=${encodeURIComponent(data.member.userId)}`;
    const res = await fetch(`/api/challenges/${data.group.id}${query}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const next = (await res.json()) as ChallengePayload;
      setData(next);
    }
  }, [data.group.id, data.member.isSelf, data.member.userId]);

  const { challenge, member, group } = data;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <Avatar className="h-12 w-12">
            <AvatarImage src={member.profileImage} alt={member.name} />
            <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">
                {member.isSelf ? "My 365-Day Chart" : `${member.name}'s Chart`}
              </h1>
              {challenge.status === "completed" && (
                <Badge variant="success">Completed!</Badge>
              )}
              {!member.isSelf && <Badge variant="outline">Read-only</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              {group.name} • Joined {formatDate(member.joinedAt)}
            </p>
          </div>
        </div>

        <Button asChild variant="outline">
          <Link href={`/groups/${group.id}`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Group
          </Link>
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              Total Saved
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {formatPKR(challenge.totalSaved)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Remaining: {formatPKR(challenge.remainingAmount)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Numbers Completed
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {challenge.completedCount}{" "}
              <span className="text-base font-normal text-muted-foreground">
                / {CHALLENGE_DAYS}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {challenge.remainingCount} numbers remaining
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-emerald-600" />
              Completion
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {challenge.completionPercentage}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={challenge.completionPercentage} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              Current Streak
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {challenge.currentStreak}{" "}
              <span className="text-base font-normal text-muted-foreground">
                day{challenge.currentStreak === 1 ? "" : "s"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="h-3 w-3" />
              Last: {formatDate(challenge.lastDepositAt)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main 365-Number Grid */}
      <Card>
        <CardHeader>
          <CardTitle>365-Day Savings Grid (Rs. 1 – Rs. 365)</CardTitle>
          <CardDescription>
            {member.isSelf
              ? "Tap any pending number to record a deposit. Tap a completed green tile to undo with confirmation."
              : "Viewing another member's group-visible progress. Only they can record or reverse their deposits."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SavingsGrid
            groupId={group.id}
            completedNumbers={challenge.completedNumbers}
            reversedNumbers={challenge.reversedNumbers}
            transactions={data.recentTransactions.map((tx) => ({
              id: tx.id,
              number: tx.number,
              status: tx.status,
            }))}
            readOnly={!member.isSelf}
            onChanged={reload}
          />
        </CardContent>
      </Card>

      {/* Recent Deposit Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-600" />
              Recent Deposits & Reversals
            </CardTitle>
            <CardDescription>Latest 15 transactions for this chart.</CardDescription>
          </div>
          {member.isSelf && (
            <Button asChild variant="outline" size="sm">
              <Link href="/history">View Full History</Link>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {data.recentTransactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No deposits recorded yet. Pick any number from 1 to 365 to begin!
            </p>
          ) : (
            <div className="divide-y divide-border">
              {data.recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold ${
                        tx.status === "completed"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300"
                      }`}
                    >
                      {tx.status === "completed" ? (
                        `#${tx.number}`
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">
                        {formatPKR(tx.amount)}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          • Number {tx.number}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tx.note || formatDateTime(tx.depositedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:text-right">
                    <Badge
                      variant={
                        tx.status === "completed" ? "success" : "destructive"
                      }
                    >
                      {tx.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(
                        tx.status === "reversed" && tx.reversedAt
                          ? tx.reversedAt
                          : tx.depositedAt
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
