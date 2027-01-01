import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import http from "http";
import express from "express";
import { app, aiRateLimiter } from "../server";
import { createRateLimiter, AI_RATE_LIMIT, FIELD_LIMITS } from "../apiLimits";

let server: http.Server;
let baseUrl: string;

beforeAll(async () => {
  delete process.env.GEMINI_API_KEY; // use the built-in fallback answers, no real AI calls
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 3000}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

afterEach(() => aiRateLimiter.reset());

const ask = (body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${baseUrl}/api/gemini/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("AI route limits", () => {
  it("answers normally and reports real remaining requests", async () => {
    const res = await ask({ prompt: "reel idea" });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-ratelimit-limit")).toBe(String(AI_RATE_LIMIT));
    expect(res.headers.get("x-ratelimit-remaining")).toBe(String(AI_RATE_LIMIT - 1));
  });

  it("refuses with 429 once one address goes over the limit", async () => {
    for (let i = 0; i < AI_RATE_LIMIT; i++) {
      expect((await ask({ prompt: `idea ${i}` })).status).toBe(200);
    }
    const res = await ask({ prompt: "one too many" });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
    expect((await res.json()).error).toBe("Too Many Requests");
  });

  it("counts all three AI routes together", async () => {
    for (let i = 0; i < AI_RATE_LIMIT; i++) {
      const path = ["/api/gemini/ask", "/api/captions/generate", "/api/reels/storyboard"][i % 3];
      const body = path === "/api/gemini/ask" ? { prompt: "x" } : { topic: "x" };
      const r = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      expect(r.status).toBe(200);
    }
    const res = await fetch(`${baseUrl}/api/reels/storyboard`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: "x" }),
    });
    expect(res.status).toBe(429);
  });

  it("does not limit the non-AI routes", async () => {
    for (let i = 0; i < AI_RATE_LIMIT + 5; i++) {
      expect((await fetch(`${baseUrl}/api/templates/trending`)).status).toBe(200);
    }
  });

  it("refuses an over-long prompt with 413", async () => {
    const res = await ask({ prompt: "a".repeat(FIELD_LIMITS.prompt + 1) });
    expect(res.status).toBe(413);
  });

  it("refuses a non-string topic with 400", async () => {
    const res = await fetch(`${baseUrl}/api/captions/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: { $gt: "" } }),
    });
    expect(res.status).toBe(400);
  });

  it("sends no CORS header to another website", async () => {
    const res = await ask({ prompt: "x" }, { Origin: "https://evil.example" });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("createRateLimiter", () => {
  it("lets an address in again after the window passes", async () => {
    let t = 1_000_000;
    const limiter = createRateLimiter(2, 1000, () => t);
    const mini = express();
    mini.get("/", limiter, (_req, res) => res.send("ok"));
    const s = http.createServer(mini);
    await new Promise<void>((r) => s.listen(0, r));
    const a = s.address();
    const url = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}/`;
    try {
      expect((await fetch(url)).status).toBe(200);
      expect((await fetch(url)).status).toBe(200);
      expect((await fetch(url)).status).toBe(429);
      t += 1001;
      expect((await fetch(url)).status).toBe(200);
    } finally {
      await new Promise<void>((r) => s.close(() => r()));
    }
  });
});
