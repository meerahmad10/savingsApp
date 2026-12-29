"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function JoinGroupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code") || "";

  const [code, setCode] = React.useState(initialCode.toUpperCase());
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not join group.");
        return;
      }
      toast.success(data.message || "Joined group!");
      router.push(`/groups/${data.group.id}`);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 animate-fade-in">
      <Button asChild variant="ghost" size="sm">
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" />
          Back to Overview
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-forest-100 text-forest-800 dark:bg-forest-900 dark:text-emerald-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle className="font-serif text-2xl font-bold">
            Join a Savings Group
          </CardTitle>
          <CardDescription>
            Enter the invitation code shared by your friend to get your own
            independent 365-day chart.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-code">Invitation Code</Label>
              <Input
                id="invite-code"
                required
                minLength={6}
                maxLength={16}
                placeholder="e.g., A7K9M2XP"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="text-center font-mono text-lg font-bold tracking-[0.25em]"
              />
            </div>
          </CardContent>

          <CardFooter className="flex justify-end gap-2">
            <Button asChild variant="outline">
              <Link href="/dashboard">Cancel</Link>
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Join Group
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}

export default function JoinGroupPage() {
  return (
    <React.Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-card" />}>
      <JoinGroupForm />
    </React.Suspense>
  );
}
