import { Request, Router } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "./lib/prisma";
import { hashApiKey } from "./lib/apiKey";
import { Problem, route } from "./http";

const projection = {
  id: true,
  name: true,
  role: true,
  workspaceId: true,
} as const;
const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
} as const;
const lifetime = 30 * 60 * 1000;
const credentials = z
  .object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(100),
  })
  .strict();
function sessionId(req: Request) {
  const token = req.headers.cookie?.match(
    /(?:^|;\s*)rn=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (!token) throw new Problem(401, "Sign in required");
  return hashApiKey(token);
}
export async function viewer(req: Request) {
  const session = await prisma.session.findUnique({
    where: { digest: sessionId(req) },
    select: { expiresAt: true, user: { select: projection } },
  });
  if (!session || session.expiresAt <= new Date())
    throw new Problem(401, "Sign in required");
  return session.user;
}
export const auth = Router();
auth.post(
  "/login",
  route(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...projection, passwordHash: true },
    });
    const valid = await bcrypt.compare(
      password,
      user?.passwordHash ??
        "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy",
    );
    if (!user || !valid) throw new Problem(401, "Email or password incorrect");
    const token = randomBytes(32).toString("hex");
    await prisma.session.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await prisma.session.create({
      data: {
        digest: hashApiKey(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + lifetime),
      },
    });
    const { passwordHash, ...identity } = user;
    res.cookie("rn", token, { ...cookie, maxAge: lifetime }).json(identity);
  }),
);
auth.get(
  "/me",
  route(async (req, res) => res.json(await viewer(req))),
);
auth.post(
  "/logout",
  route(async (req, res) => {
    await prisma.session.deleteMany({ where: { digest: sessionId(req) } });
    res.clearCookie("rn", cookie).sendStatus(204);
  }),
);
