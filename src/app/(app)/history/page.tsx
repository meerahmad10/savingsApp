"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  Loader2,
  RotateCcw,
  ShieldCheck,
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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime, formatPKR } from "@/lib/utils";

interface HistoryItem {
  id: string;
  number: number;
  amount: number;
  note: string;
  status: "completed" | "reversed";
  depositedAt: string;
  reversedAt: string | null;
  groupName: string;
  canReverse: boolean;
}

interface AuditEntry {
  id: string;
  action: string;
  number: number | null;
  amount: number | null;
  details: string;
  groupName: string;
  timestamp: string;
}

export default function HistoryPage() {
  const [items, setItems] = React.useState<HistoryItem[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AuditEntry[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "completed" | "reversed">("all");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [reversingId, setReversingId] = React.useState<string | null>(null);

  const loadDeposits = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "15",
      });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const res = await fetch(`/api/deposits?${qs.toString()}`);
      const data = await res.json();
      setItems(data.items || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  const loadAudit = React.useCallback(async () => {
    const res = await fetch("/api/audit?limit=30");
    if (res.ok) {
      const data = await res.json();
      setAuditLogs(data.logs || []);
    }
  }, []);

  React.useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  React.useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const handleReverse = async (item: HistoryItem) => {
    const confirmed = window.confirm(
      `Reverse deposit #${item.number} (${formatPKR(item.amount)}) from ${item.groupName}?`
    );
    if (!confirmed) return;

    setReversingId(item.id);
    try {
      const res = await fetch(`/api/deposits/${item.id}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Reversed from deposit history" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not reverse deposit.");
        return;
      }
      toast.success(`Reversed #${item.number}. Audit log updated.`);
      await Promise.all([loadDeposits(), loadAudit()]);
    } finally {
      setReversingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold tracking-tight">
          <HistoryIcon className="h-7 w-7 text-emerald-600" />
          Deposit History & Audit Trail
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paginated record of all your deposits, reversals, and group activity logs.
        </p>
      </div>

      <Tabs defaultValue="deposits">
        <TabsList>
          <TabsTrigger value="deposits">Deposits</TabsTrigger>
          <TabsTrigger value="audit">
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
            Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="deposits">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Your Transactions</CardTitle>
                <CardDescription>Page {page} of {totalPages}</CardDescription>
              </div>
              <div className="flex gap-1.5">
                {(["all", "completed", "reversed"] as const).map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant={statusFilter === s ? "default" : "outline"}
                    className="capitalize"
                    onClick={() => {
                      setStatusFilter(s);
                      setPage(1);
                    }}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No deposit transactions found.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {items.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold ${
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
                            {formatPKR(tx.amount)} • {tx.groupName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tx.note || `Challenge tile #${tx.number}`} •{" "}
                            {formatDateTime(tx.depositedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            tx.status === "completed" ? "success" : "destructive"
                          }
                        >
                          {tx.status}
                        </Badge>
                        {tx.canReverse && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReverse(tx)}
                            disabled={reversingId === tx.id}
                          >
                            {reversingId === tx.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            Undo
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {page} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
              <CardDescription>
                Immutable record of deposits, reversals, and group actions.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {auditLogs.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No audit events yet.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            log.action.includes("REVERSED") ||
                            log.action.includes("REMOVED")
                              ? "destructive"
                              : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {log.action.replace(/_/g, " ")}
                        </Badge>
                        {log.groupName && (
                          <span className="text-xs text-muted-foreground">
                            {log.groupName}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm">{log.details}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
