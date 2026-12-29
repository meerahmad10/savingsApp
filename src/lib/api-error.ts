import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/auth";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }

  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  if (err instanceof ZodError) {
    const first = err.errors[0];
    return NextResponse.json(
      {
        error: first?.message || "Invalid input",
        issues: err.errors.map((e) => ({
          path: e.path.join("."),
          message: e.message,
        })),
      },
      { status: 400 }
    );
  }

  if (err && typeof err === "object") {
    const anyErr = err as { code?: number; name?: string; message?: string };
    if (anyErr.code === 11000) {
      return NextResponse.json(
        { error: "This record already exists." },
        { status: 409 }
      );
    }
    if (anyErr.name === "CastError") {
      return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
    }
    if (anyErr.name === "ValidationError") {
      return NextResponse.json(
        { error: anyErr.message || "Validation failed." },
        { status: 400 }
      );
    }
  }

  console.error("[Farewell Fund API Error]", err);
  return NextResponse.json(
    { error: "An unexpected server error occurred. Please try again." },
    { status: 500 }
  );
}
