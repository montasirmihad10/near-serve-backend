// backend/src/modules/Leaderboard/leaderboard.routes.ts

import express from "express";
import { leaderboardControllers } from "./leaderboard.controller";
import auth from "../../middlewares/auth";

const router = express.Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.get("/overall", leaderboardControllers.getOverallLeaderboard);
router.get("/categories", leaderboardControllers.getLeaderboardCategories);
router.get(
  "/category/:category",
  leaderboardControllers.getCategoryLeaderboard,
);

// ─── Admin — manually trigger regeneration ───────────────────────────────────
router.post(
  "/generate",
  auth("admin"),
  leaderboardControllers.generateLeaderboard,
);

export const leaderboardRoutes = router;
