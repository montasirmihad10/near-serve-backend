// backend/src/utils/cron/leaderboardCron.ts

import cron from "node-cron";
import { leaderboardServices } from "../../modules/Leaderboard/leaderboard.service";

export const startLeaderboardCron = () => {
  // runs every Sunday at midnight
  cron.schedule("0 0 * * 0", async () => {
    console.log("🏆 Running weekly leaderboard update...");
    try {
      await leaderboardServices.generateLeaderboard();
      console.log("✅ Weekly leaderboard updated");
    } catch (err) {
      console.log("❌ Leaderboard cron failed:", err);
    }
  });

  console.log("🕐 Leaderboard cron job scheduled — every Sunday midnight");
};
