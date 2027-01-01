import type { Request, Response, NextFunction } from "express";

// Limits for the AI routes. Every call to these routes can spend Gemini
// credits on the owner's key, and none of them needs a sign-in, so anyone who
// finds the server could otherwise call them in a loop.

export const AI_RATE_LIMIT = Number(process.env.AI_RATE_LIMIT || 20); // requests
export const AI_RATE_WINDOW_MS = Number(process.env.AI_RATE_WINDOW_MS || 10 * 60 * 1000); // 10 minutes

export const FIELD_LIMITS: Record<string, number> = {
  prompt: 2000,
  context: 4000,
  systemInstruction: 2000,
  topic: 200,
  tone: 40,
  docText: 20000,
  customPrompt: 2000,
  customCTA: 200,
  currentContent: 5000,
  instruction: 500,
  docTitle: 300,
};

type Bucket = { count: number; resetAt: number };

/**
 * A small fixed-window limiter kept in memory, one counter per client IP.
 * It resets when the server restarts, which is fine for one small server.
 */
export function createRateLimiter(limit = AI_RATE_LIMIT, windowMs = AI_RATE_WINDOW_MS, now: () => number = Date.now) {
  const buckets = new Map<string, Bucket>();

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const t = now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= t) {
      bucket = { count: 0, resetAt: t + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, limit - bucket.count);
    res.setHeader("X-RateLimit-Limit", String(limit));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > limit) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - t) / 1000)));
      return res.status(429).json({
        error: "Too Many Requests",
        message: "Too many AI requests from this address. Please wait and try again.",
        status: "error",
      });
    }

    // Drop old counters now and then so the map can't grow without end.
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= t) buckets.delete(k);
    }
    next();
  };

  return Object.assign(middleware, { reset: () => buckets.clear() });
}

/** Refuses text fields that are not strings or are longer than FIELD_LIMITS allows. */
export function limitFields(req: Request, res: Response, next: NextFunction) {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  for (const [field, max] of Object.entries(FIELD_LIMITS)) {
    const value = (body as Record<string, unknown>)[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") {
      return res.status(400).json({ error: "Bad Request", message: `Field "${field}" must be a string.`, status: "error" });
    }
    if (value.length > max) {
      return res.status(413).json({
        error: "Payload Too Large",
        message: `Field "${field}" must be ${max} characters or fewer.`,
        status: "error",
      });
    }
  }
  next();
}
