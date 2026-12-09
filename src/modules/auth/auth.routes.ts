import { Router } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../../lib/auth.js";

export const authRouter = Router();

/**
 * Who is signed in. Returns only what a client needs: never the session token,
 * IP or user agent. The token lives in an httpOnly cookie precisely so that
 * page scripts cannot read it, and echoing it here would undo that.
 */
authRouter.get("/me", async (request, response) => {
  const result = await auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });

  if (!result) return response.status(401).json({ message: "Unauthorized" });

  return response.json({
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      image: result.user.image,
    },
    activeOrganizationId: result.session.activeOrganizationId ?? null,
  });
});
