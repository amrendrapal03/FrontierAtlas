import { Hono } from "hono";

import {
  signup,
  login,
  googleLogin,
  googleCallback,
  githubLogin,
  githubCallback,
  logout,
  refresh,
  me,
} from "../controllers/auth.controller.js";

import { authMiddleware } from "../middleware/auth.middleware.js";
import { rateLimit } from "../middleware/rate-limit.middleware.js";

type AuthVariables = {
  prisma: any;
  userId: string;
};

const auth = new Hono<{
  Variables: AuthVariables;
}>();

const credentialRateLimit = rateLimit({
  prefix: "auth-credentials",
  limit: 10,
  windowSeconds: 15 * 60,
});

const oauthRateLimit = rateLimit({
  prefix: "auth-oauth",
  limit: 30,
  windowSeconds: 10 * 60,
});

const sessionRateLimit = rateLimit({
  prefix: "auth-session",
  limit: 30,
  windowSeconds: 15 * 60,
});

auth.post("/signup", credentialRateLimit, signup);

auth.post("/login", credentialRateLimit, login);

auth.get("/google", oauthRateLimit, googleLogin);
auth.get("/google/callback", oauthRateLimit, googleCallback);

auth.get("/github", oauthRateLimit, githubLogin);
auth.get("/github/callback", oauthRateLimit, githubCallback);

auth.post("/logout", logout);

auth.post("/refresh", sessionRateLimit, refresh);

auth.get(
  "/me",
  authMiddleware,
  me
);

export default auth;
