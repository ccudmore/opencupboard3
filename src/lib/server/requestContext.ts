import { AsyncLocalStorage } from "node:async_hooks";

// What is known about the request being handled, so code deep in the server (the audit log, for one) can
// say who did something and from where without every function being passed the request.
// hooks.server.ts starts it for each request and fills in the user once they are known.
export type RequestContext = {
  ip?: string;
  userAgent?: string;
  actor?: { id: string; name: string; email: string } | null;
};

export const requestContext = new AsyncLocalStorage<RequestContext>();
