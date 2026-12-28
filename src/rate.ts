import { RequestHandler } from "express";
// One loopback process. Every window expires as a unit to bound retained keys.
export function limit(max: number, windowMs = 60000): RequestHandler {
  const counts = new Map<string, number>();
  let reset = Date.now() + windowMs;
  return (req, res, next) => {
    const now = Date.now();
    if (now >= reset) {
      counts.clear();
      reset = now + windowMs;
    }
    const ip = req.ip ?? "unknown";
    const used = (counts.get(ip) ?? 0) + 1;
    counts.set(ip, used);
    if (used <= max) return next();
    res
      .set("Retry-After", String(Math.ceil((reset - now) / 1000)))
      .status(429)
      .json({ error: "Rate limit reached", requestId: res.locals.requestId });
  };
}
