import { clerkClient, getAuth } from "@clerk/express";
import { hasClerkKeys, isProduction } from "../configs/env.js";
import { ensureDb } from "../configs/db.js";

export const FREE_LIMIT = 10;

// Identifies the user. Sets req.userId and req.plan.
export const auth = async (req, res, next) => {
  try {
    if (hasClerkKeys) {
      const { userId, has } = getAuth(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthenticated" });
      }
      req.userId = userId;
      req.plan = has({ plan: "premium" }) ? "premium" : "free";
    } else if (!isProduction) {
      req.userId = "dev-user";
      req.plan = "free";
    } else {
      return res.status(401).json({ success: false, error: "Authentication is not configured" });
    }

    await ensureDb();
    next();
  } catch (error) {
    next(error);
  }
};

export const getFreeUsage = async (userId) => {
  if (!hasClerkKeys) return 0;
  const user = await clerkClient.users.getUser(userId);
  return Number(user.privateMetadata?.free_usage) || 0;
};

// Blocks free users who have used up their AI generations. Runs after auth, and
// only on AI routes, so the dashboard and community stay reachable.
export const checkUsage = async (req, res, next) => {
  try {
    req.free_usage = 0;
    if (hasClerkKeys && req.plan !== "premium") {
      req.free_usage = await getFreeUsage(req.userId);
      if (req.free_usage >= FREE_LIMIT) {
        return res.status(403).json({
          success: false,
          code: "FREE_LIMIT_REACHED",
          error: "Free limit reached. Upgrade to premium for more usage.",
        });
      }
    }
    next();
  } catch (error) {
    next(error);
  }
};

export const recordUsage = async (req) => {
  if (!hasClerkKeys || req.plan === "premium") return;
  try {
    // updateUserMetadata merges, so other private metadata is kept
    await clerkClient.users.updateUserMetadata(req.userId, {
      privateMetadata: { free_usage: req.free_usage + 1 },
    });
  } catch (error) {
    console.error("Failed to update usage:", error.message);
  }
};
