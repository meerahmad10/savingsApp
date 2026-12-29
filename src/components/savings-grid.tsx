"use client";

import * as React from "react";
import { Check, RotateCcw, Search, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CHALLENGE_DAYS, cn, formatPKR } from "@/lib/utils";

type FilterMode = "all" | "pending" | "completed" | "reversed";
type RangeMode = "all" | "1-100" | "101-200" | "201-300" | "301-365";

export interface GridTransactionRef {
  id: string;
  number: number;
  status: "completed" | "reversed";
}

interface SavingsGridProps {
  groupId: string;
  completedNumbers: number[];
  reversedNumbers: number[];
  transactions: GridTransactionRef[];
  readOnly?: boolean;
  onChanged: () => void | Promise<void>;
}

const ALL_NUMBERS = Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1);

export function SavingsGrid({
  groupId,
  completedNumbers,
  reversedNumbers,
  transactions,
  readOnly = false,
  onChanged,
}: SavingsGridProps) {
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<FilterMode>("all");
  const [range, setRange] = React.useState<RangeMode>("all");

  const [selectedDeposit, setSelectedDeposit] = React.useState<number | null>(null);
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const [selectedReverse, setSelectedReverse] = React.useState<{
    number: number;
    transactionId: string;
  } | null>(null);
  const [reverseReason, setReverseReason] = React.useState("");

  const completedSet = React.useMemo(
    () => new Set(completedNumbers),
    [completedNumbers]
  );
  const reversedSet = React.useMemo(
    () => new Set(reversedNumbers),
    [reversedNumbers]
  );

  const activeTxByNumber = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const tx of transactions) {
      if (tx.status === "completed") {
        map.set(tx.number, tx.id);
      }
    }
    return map;
  }, [transactions]);

  const filteredNumbers = React.useMemo(() => {
    const trimmed = search.trim();
    return ALL_NUMBERS.filter((num) => {
      if (trimmed && !String(num).includes(trimmed)) return false;

      if (range === "1-100" && num > 100) return false;
      if (range === "101-200" && (num < 101 || num > 200)) return false;
      if (range === "201-300" && (num < 201 || num > 300)) return false;
      if (range === "301-365" && num < 301) return false;

      const isCompleted = completedSet.has(num);
      const isReversed = reversedSet.has(num);

      if (filter === "completed") return isCompleted;
      if (filter === "pending") return !isCompleted;
      if (filter === "reversed") return isReversed && !isCompleted;
      return true;
    });
  }, [search, filter, range, completedSet, reversedSet]);

  const handleTileClick = async (num: number) => {
    if (readOnly) {
      toast.info(
        completedSet.has(num)
          ? `${formatPKR(num)} completed by this member.`
          : `${formatPKR(num)} is still pending.`
      );
      return;
    }

    if (completedSet.has(num)) {
      let txId = activeTxByNumber.get(num);
      // If transaction isn't in the recent slice, look it up on demand
      if (!txId) {
        try {
          const res = await fetch(
            `/api/deposits?groupId=${groupId}&number=${num}&status=completed&limit=5`
          );
          const data = await res.json();
          txId = data?.items?.[0]?.id;
        } catch {
          toast.error("Could not load deposit record for reversal.");
          return;
        }
      }
      if (!txId) {
        toast.info(`Number #${num} is completed.`);
        return;
      }
      setReverseReason("");
      setSelectedReverse({ number: num, transactionId: txId });
      return;
    }

    setNote("");
    setSelectedDeposit(num);
  };

  const confirmDeposit = async () => {
    if (selectedDeposit === null) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          number: selectedDeposit,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record deposit.");
        return;
      }
      toast.success(`Saved ${formatPKR(selectedDeposit)}! Keep going!`);
      setSelectedDeposit(null);
      setNote("");
      await onChanged();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReverse = async () => {
    if (!selectedReverse) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/deposits/${selectedReverse.transactionId}/reverse`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason: reverseReason.trim() || "Recorded by mistake",
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to reverse deposit.");
        return;
      }
      toast.success(
        `Reversed #${selectedReverse.number} (${formatPKR(selectedReverse.number)}).`
      );
      setSelectedReverse(null);
      await onChanged();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const pickRandomPending = () => {
    const pending = ALL_NUMBERS.filter((n) => !completedSet.has(n));
    if (pending.length === 0) {
      toast.success("All 365 numbers are completed! Amazing work!");
      return;
    }
    const choice = pending[Math.floor(Math.random() * pending.length)];
    setNote("");
    setSelectedDeposit(choice);
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              inputMode="numeric"
              placeholder="Search number (1-365)..."
              value={search}
              onChange={(e) => setSearch(e.target.value.replace(/[^\d]/g, ""))}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "pending", "completed", "reversed"] as FilterMode[]).map(
              (mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors",
                    filter === mode
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary"
                  )}
                >
                  {mode}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {(["all", "1-100", "101-200", "201-300", "301-365"] as RangeMode[]).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
                    range === r
                      ? "bg-secondary text-foreground font-semibold"
                      : "text-muted-foreground hover:bg-secondary/60"
                  )}
                >
                  {r === "all" ? "All" : r}
                </button>
              )
            )}
          </div>

          {!readOnly && (
            <Button size="sm" variant="secondary" onClick={pickRandomPending}>
              <Sparkles className="h-3.5 w-3.5" />
              Surprise Pick
            </Button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-600" />
          Completed ({completedNumbers.length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-border bg-muted" />
          Pending ({CHALLENGE_DAYS - completedNumbers.length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-red-400 bg-red-50 dark:bg-red-950/60" />
          Reversed ({reversedNumbers.length})
        </span>
        {readOnly && (
          <Badge variant="outline" className="ml-auto">
            View-only mode
          </Badge>
        )}
      </div>

      {/* 365-Number Grid */}
      {filteredNumbers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          No numbers match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-[repeat(15,minmax(0,1fr))]">
          {filteredNumbers.map((num) => {
            const isCompleted = completedSet.has(num);
            const isReversed = !isCompleted && reversedSet.has(num);

            return (
              <button
                key={num}
                type="button"
                onClick={() => handleTileClick(num)}
                title={
                  isCompleted
                    ? `#${num} (${formatPKR(num)}) — Completed${readOnly ? "" : " • Click to undo"}`
                    : isReversed
                      ? `#${num} (${formatPKR(num)}) — Previously reversed • Click to deposit`
                      : `#${num} (${formatPKR(num)}) — Pending`
                }
                className={cn(
                  "group relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isCompleted
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    : isReversed
                      ? "border-red-300 bg-red-50 text-red-700 hover:border-red-400 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                      : "border-border/80 bg-muted/55 text-foreground/85 hover:border-primary/50 hover:bg-secondary hover:text-foreground",
                  !readOnly && "active:scale-95"
                )}
              >
                <span>{num}</span>
                {isCompleted ? (
                  <Check className="h-3 w-3 stroke-[3] text-emerald-50" />
                ) : isReversed ? (
                  <RotateCcw className="h-2.5 w-2.5 text-red-500" />
                ) : (
                  <span className="text-[9px] font-normal text-muted-foreground opacity-80">
                    Rs.{num}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Deposit Confirmation Modal */}
      <Dialog
        open={selectedDeposit !== null}
        onOpenChange={(open) => !open && setSelectedDeposit(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deposit</DialogTitle>
            <DialogDescription>
              Record this deposit in MongoDB Atlas and mark number{" "}
              <strong className="text-foreground">#{selectedDeposit}</strong> as
              completed.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Deposit Amount
            </p>
            <p className="mt-1 font-serif text-3xl font-bold text-emerald-900 dark:text-emerald-100">
              {formatPKR(selectedDeposit ?? 0)}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deposit-note">Note (optional)</Label>
            <Input
              id="deposit-note"
              placeholder="e.g., Saved from lunch budget"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSelectedDeposit(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={confirmDeposit} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Deposit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reverse Deposit Confirmation Modal */}
      <Dialog
        open={selectedReverse !== null}
        onOpenChange={(open) => !open && setSelectedReverse(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reverse Deposit #{selectedReverse?.number}?</DialogTitle>
            <DialogDescription>
              This will undo{" "}
              <strong className="text-foreground">
                {formatPKR(selectedReverse?.number ?? 0)}
              </strong>{" "}
              from your challenge total and log a reversal entry in your audit
              trail.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="reverse-reason">Reason (optional)</Label>
            <Input
              id="reverse-reason"
              placeholder="e.g., Clicked the wrong number"
              value={reverseReason}
              maxLength={200}
              onChange={(e) => setReverseReason(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSelectedReverse(null)}
              disabled={submitting}
            >
              Keep Deposit
            </Button>
            <Button
              variant="destructive"
              onClick={confirmReverse}
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Reversal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
