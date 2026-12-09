import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { errorMiddleware } from "./middleware/error.middleware.js";
import { routes } from "./routes/index.js";
import { auth } from "./lib/auth.js";
import { env } from "./config/env.js";
import { UPLOADS_DIR } from "./lib/uploads.js";

export const app = express();

// Don't advertise the server software.
app.disable("x-powered-by");

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

// Uploaded files (profile photos). Never executed or sniffed as HTML.
app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    dotfiles: "deny",
    index: false,
    maxAge: "7d",
    setHeaders: (response) => {
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.setHeader("Content-Security-Policy", "default-src 'none'");
      response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  }),
);
app.use(routes);
app.use(errorMiddleware);