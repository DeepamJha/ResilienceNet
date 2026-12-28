import {
  Request,
  Response,
  RequestHandler,
  ErrorRequestHandler,
} from "express";
import { ZodError } from "zod";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function route(
  action: (req: Request, res: Response) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    action(req, res).catch(next);
  };
}
export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  const status =
    err instanceof Problem
      ? err.status
      : err instanceof ZodError || err.type === "entity.parse.failed"
        ? 400
        : err.type === "entity.too.large"
          ? 413
          : 500;
  const error =
    err instanceof Problem
      ? err.message
      : status === 500
        ? "Request failed"
        : "Invalid request";
  res.status(status).json({ error, requestId: res.locals.requestId });
};
