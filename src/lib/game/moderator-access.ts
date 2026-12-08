import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const attempts = { count: 0, resetAt: 0 };
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60_000;

export const verifyModeratorPassword = createServerFn({ method: "POST" })
  .validator(z.object({ password: z.string().min(1).max(128) }))
  .handler(async ({ data }) => {
    const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
    assertSameSiteRequest();

    const now = Date.now();
    if (now >= attempts.resetAt) {
      attempts.count = 0;
      attempts.resetAt = now + WINDOW_MS;
    }
    if (attempts.count >= MAX_ATTEMPTS) {
      return { ok: false as const, reason: "rate-limited" as const };
    }
    attempts.count += 1;

    const expected = process.env.SCUDETTO_MODERATOR_PASSWORD;
    if (!expected) {
      return { ok: false as const, reason: "not-configured" as const };
    }

    const { createHash, timingSafeEqual } = await import("node:crypto");
    const expectedDigest = createHash("sha256").update(expected).digest();
    const providedDigest = createHash("sha256").update(data.password).digest();
    if (!timingSafeEqual(expectedDigest, providedDigest)) {
      return { ok: false as const, reason: "invalid" as const };
    }

    attempts.count = 0;
    return { ok: true as const };
  });
