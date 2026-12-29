"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Crown,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Shield,
  Trash2,
  Trophy,
  Users,
  Wallet,
  Target,
  TrendingUp,
  ArrowRight,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MemberComparisonChart } from "@/components/member-comparison-chart";
import type { GroupDetailDTO, MemberProgressDTO } from "@/lib/services/group-service";
import { formatDate, formatPKR, getInitials } from "@/lib/utils";

type SortMode = "savings" | "completed" | "percentage";

interface GroupDashboardClientProps {
  initialData: GroupDetailDTO;
  currentUserId: string;
}

export function GroupDashboardClient({
  initialData,
  currentUserId,
}: GroupDashboardClientProps) {
  const router = useRouter();
  const [data, setData] = React.useState<GroupDetailDTO>(initialData);
  const [sortBy, setSortBy] = React.useState<SortMode>("savings");
  const [copiedType, setCopiedType] = React.useState<"code" | "link" | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [removeTarget, setRemoveTarget] = React.useState<MemberProgressDTO | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<MemberProgressDTO | null>(null);
  const [leaveOpen, setLeaveOpen] = React.useState(false);

  const refreshGroup = React.useCallback(async () => {
    const res = await fetch(`/api/groups/${data.group.id}`, { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as GroupDetailDTO;
      setData(next);
    }
  }, [data.group.id]);

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/groups/join?code=${data.group.inviteCode}`
      : `/groups/join?code=${data.group.inviteCode}`;

  const copyValue = async (type: "code" | "link") => {
    const text = type === "code" ? data.group.inviteCode : inviteLink;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      toast.success(
        type === "code" ? "Invitation code copied!" : "Shareable invite link copied!"
      );
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  const rotateInviteCode = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${data.group.id}/invite`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not rotate code.");
        return;
      }
      toast.success("New invitation code generated.");
      await refreshGroup();
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/groups/${data.group.id}/members/${removeTarget.userId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not remove member.");
        return;
      }
      toast.success(`${removeTarget.name} removed from group.`);
      setRemoveTarget(null);
      await refreshGroup();
    } finally {
      setBusy(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/groups/${data.group.id}/transfer-ownership`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newOwnerId: transferTarget.userId }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not transfer ownership.");
        return;
      }
      toast.success(`Ownership transferred to ${transferTarget.name}.`);
      setTransferTarget(null);
      await refreshGroup();
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveGroup = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${data.group.id}/leave`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not leave group.");
        return;
      }
      toast.success("You left the group.");
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const leaderboard = React.useMemo(() => {
    return [...data.members].sort((a, b) => {
      if (sortBy === "completed") return b.completedCount - a.completedCount || b.totalSaved - a.totalSaved;
      if (sortBy === "percentage") return b.completionPercentage - a.completionPercentage || b.totalSaved - a.totalSaved;
      return b.totalSaved - a.totalSaved || b.completedCount - a.completedCount;
    });
  }, [data.members, sortBy]);

  const chartData = React.useMemo(
    () =>
      data.members.slice(0, 12).map((m) => ({
        name: m.name.split(" ")[0],
        totalSaved: m.totalSaved,
        completedCount: m.completedCount,
      })),
    [data.members]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-3xl font-bold tracking-tight">
              {data.group.name}
            </h1>
            {data.group.isOwner && (
              <Badge variant="default" className="gap-1">
                <Crown className="h-3 w-3" /> Owner
              </Badge>
            )}
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            {data.group.description ||
              "365-day farewell trip savings group. Every member tracks their own chart from Rs. 1 to Rs. 365."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link href={`/groups/${data.group.id}/challenge`}>
              Open My 365 Grid
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" onClick={() => setLeaveOpen(true)}>
            <LogOut className="h-4 w-4" />
            Leave
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              Total Group Savings
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {formatPKR(data.stats.totalGroupSaved)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Across {data.stats.memberCount} member
              {data.stats.memberCount === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-emerald-600" />
              Group Target
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {formatPKR(data.stats.groupTarget)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {formatPKR(Math.max(0, data.stats.groupTarget - data.stats.totalGroupSaved))}{" "}
              remaining
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
              Overall Completion
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {data.stats.groupCompletionPercentage}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={data.stats.groupCompletionPercentage} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              Members & Numbers
            </CardDescription>
            <CardTitle className="font-serif text-2xl font-bold">
              {data.stats.memberCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.stats.totalCompletedNumbers} / {data.stats.totalPossibleNumbers}{" "}
              numbers completed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Invite Banner */}
      <Card className="border-emerald-200/80 bg-forest-50/70 dark:border-emerald-900/60 dark:bg-forest-900/30">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="text-sm font-semibold">Invite friends to this group</p>
            <p className="text-xs text-muted-foreground">
              Share the code or link so classmates get their own 365-day chart.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-bold tracking-widest">
              {data.group.inviteCode}
            </code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyValue("code")}
            >
              {copiedType === "code" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy Code
            </Button>
            <Button size="sm" onClick={() => copyValue("link")}>
              {copiedType === "link" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              Copy Link
            </Button>
            {data.group.myRole === "admin" && (
              <Button
                size="sm"
                variant="ghost"
                onClick={rotateInviteCode}
                disabled={busy}
                title="Generate new invitation code"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs: Overview / Members / Leaderboard */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Comparison Chart</TabsTrigger>
          <TabsTrigger value="members">
            Members ({data.members.length})
          </TabsTrigger>
          <TabsTrigger value="leaderboard">
            <Trophy className="mr-1.5 h-3.5 w-3.5" />
            Leaderboard
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>Member Savings Comparison</CardTitle>
              <CardDescription>
                Live totals calculated directly from MongoDB Atlas aggregations.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MemberComparisonChart data={chartData} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle>Group Members</CardTitle>
              <CardDescription>
                Click any member to inspect their read-only 365-day progress chart.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {data.members.map((member) => {
                const isMe = member.userId === currentUserId;
                return (
                  <div
                    key={member.userId}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <Link
                      href={
                        isMe
                          ? `/groups/${data.group.id}/challenge`
                          : `/groups/${data.group.id}/members/${member.userId}`
                      }
                      className="group flex flex-1 items-center gap-3"
                    >
                      <Avatar>
                        <AvatarImage src={member.profileImage} alt={member.name} />
                        <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold group-hover:text-primary">
                            {member.name}
                            {isMe ? " (You)" : ""}
                          </span>
                          {member.isOwner ? (
                            <Badge variant="default" className="text-[10px]">
                              Owner
                            </Badge>
                          ) : member.role === "admin" ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Admin
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Joined {formatDate(member.joinedAt)} •{" "}
                          {member.completedCount}/365 completed
                        </p>
                      </div>
                    </Link>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {formatPKR(member.totalSaved)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {member.completionPercentage}% done
                        </p>
                      </div>

                      {data.group.isOwner && !isMe && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setTransferTarget(member)}
                          title="Transfer group ownership"
                        >
                          <Shield className="h-3.5 w-3.5" />
                        </Button>
                      )}

                      {data.group.myRole === "admin" && !isMe && !member.isOwner && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => setRemoveTarget(member)}
                          title="Remove member"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leaderboard">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Group Leaderboard</CardTitle>
                <CardDescription>
                  Rank members by total saved, completed numbers, or percentage.
                </CardDescription>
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
            </CardHeader>
            <CardContent className="space-y-3">
              {leaderboard.map((member, index) => (
                <Link
                  key={member.userId}
                  href={
                    member.userId === currentUserId
                      ? `/groups/${data.group.id}/challenge`
                      : `/groups/${data.group.id}/members/${member.userId}`
                  }
                  className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-background/50 p-4 transition-colors hover:bg-secondary/40 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 sm:w-56">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        index === 0
                          ? "bg-amber-400 text-amber-950"
                          : index === 1
                            ? "bg-slate-300 text-slate-900"
                            : index === 2
                              ? "bg-orange-300 text-orange-950"
                              : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={member.profileImage} alt={member.name} />
                      <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{member.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.completedCount} / 365 numbers
                      </p>
                    </div>
                  </div>

                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold">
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
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Remove Member Dialog */}
      <Dialog
        open={removeTarget !== null}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {removeTarget?.name}?</DialogTitle>
            <DialogDescription>
              They will lose access to this group dashboard. Their past deposit
              records remain preserved for auditing.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemoveMember}
              disabled={busy}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Remove Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Ownership Dialog */}
      <Dialog
        open={transferTarget !== null}
        onOpenChange={(open) => !open && setTransferTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transfer Ownership?</DialogTitle>
            <DialogDescription>
              <strong>{transferTarget?.name}</strong> will become the new owner
              and administrator of <strong>{data.group.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleTransferOwnership} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Transfer Ownership
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Leave Group Dialog */}
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave {data.group.name}?</DialogTitle>
            <DialogDescription>
              {data.group.isOwner && data.members.length > 1
                ? "As the group owner, you must transfer ownership to another member before leaving."
                : "You will be removed from this group dashboard and leaderboard."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleLeaveGroup}
              disabled={busy || (data.group.isOwner && data.members.length > 1)}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Leave Group
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
