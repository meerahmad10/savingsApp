"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [devLink, setDevLink] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not process request.");
        return;
      }
      setSubmitted(true);
      if (data.devResetUrl) {
        setDevLink(data.devResetUrl);
      }
      toast.success("Password reset request submitted.");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-lg shadow-forest-950/5">
      <CardHeader className="text-center">
        <CardTitle className="font-serif text-2xl font-bold">
          Reset password
        </CardTitle>
        <CardDescription>
          Enter your email and we&apos;ll send a secure reset link.
        </CardDescription>
      </CardHeader>

      {submitted ? (
        <CardContent className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <MailCheck className="h-6 w-6" />
          </div>
          <p className="text-sm text-muted-foreground">
            If an account exists for <strong>{email}</strong>, a password reset
            link valid for 30 minutes has been created.
          </p>
          {devLink && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-xs dark:border-amber-800 dark:bg-amber-950/50">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Development Mode Preview Link (SMTP not configured):
              </p>
              <Link
                href={devLink}
                className="mt-1 block break-all text-primary underline"
              >
                {devLink}
              </Link>
            </div>
          )}
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Back to Sign in</Link>
          </Button>
        </CardContent>
      ) : (
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                required
                placeholder="ali@university.edu.pk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Reset Link
            </Button>
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground hover:underline"
            >
              Back to Sign in
            </Link>
          </CardFooter>
        </form>
      )}
    </Card>
  );
}
