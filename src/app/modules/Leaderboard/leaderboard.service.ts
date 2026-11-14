/* eslint-disable @typescript-eslint/no-explicit-any */
// backend/src/modules/Leaderboard/leaderboard.service.ts

import { ProviderModel } from "../Providers/provider.model";
import { ReviewModel } from "../Review/review.model";
import { LeaderboardModel } from "./leaderboard.model";

// ─── Helper — get badge based on rank ────────────────────────────────────────
const getBadge = (rank: number): "gold" | "silver" | "bronze" | "top10" => {
  if (rank === 1) return "gold";
  if (rank === 2) return "silver";
  if (rank === 3) return "bronze";
  return "top10";
};

// ─── Build leaderboard data for a set of providers ───────────────────────────
const buildLeaderboardEntries = async (providers: any[], limit: number) => {
  const entries = await Promise.all(
    providers.slice(0, limit).map(async (provider, index) => {
      const reviews = await ReviewModel.find({
        providerId: provider._id,
        isDeleted: false,
      }).select("rating");

      const avgRating =
        reviews.length > 0
          ? parseFloat(
              (
                reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
              ).toFixed(1),
            )
          : 0;

      const user = provider.userId as any;

      return {
        rank: index + 1,
        providerId: provider._id.toString(),
        userId: user?._id?.toString() || "",
        name: user?.name || "Unknown",
        avatar: user?.avatar || null,
        trustScore: provider.trustScore || 0,
        totalJobs: provider.totalJobs || 0,
        completionRate: provider.completionRate || 0,
        avgRating,
        badge: getBadge(index + 1),
      };
    }),
  );

  return entries;
};

// ─── Generate and cache leaderboard ──────────────────────────────────────────
const generateLeaderboard = async () => {
  console.log("🏆 Generating leaderboard...");

  const topProviders = await ProviderModel.find({ isApproved: true })
    .populate("userId", "name avatar")
    .sort({ trustScore: -1, totalJobs: -1, completionRate: -1 })
    .limit(10);

  // ─── Overall leaderboard ──────────────────────────────────────────────
  const overallEntries = await buildLeaderboardEntries(topProviders, 10);

  await LeaderboardModel.findOneAndUpdate(
    { type: "overall", category: null },
    {
      $set: {
        type: "overall",
        category: null,
        providers: overallEntries,
        generatedAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );

  // ─── Per category leaderboards ────────────────────────────────────────
  const allCategories = await ProviderModel.distinct("categories", {
    isApproved: true,
  });

  for (const category of allCategories) {
    const categoryProviders = await ProviderModel.find({
      isApproved: true,
      categories: { $in: [category] },
    })
      .populate("userId", "name avatar")
      .sort({ trustScore: -1, totalJobs: -1 })
      .limit(10);

    if (categoryProviders.length === 0) continue;

    const categoryEntries = await buildLeaderboardEntries(
      categoryProviders,
      10,
    );

    await LeaderboardModel.findOneAndUpdate(
      { type: "category", category },
      {
        $set: {
          type: "category",
          category,
          providers: categoryEntries,
          generatedAt: new Date(),
        },
      },
      { upsert: true, new: true },
    );
  }

  console.log("✅ Leaderboard generated successfully");
  return { message: "Leaderboard generated", categories: allCategories.length };
};

// ─── Get overall leaderboard ──────────────────────────────────────────────────
const getOverallLeaderboard = async () => {
  const leaderboard = await LeaderboardModel.findOne({
    type: "overall",
    category: null,
  });

  if (!leaderboard) {
    // generate on first request if not cached
    await generateLeaderboard();
    return await LeaderboardModel.findOne({ type: "overall", category: null });
  }

  return leaderboard;
};

// ─── Get category leaderboard ─────────────────────────────────────────────────
const getCategoryLeaderboard = async (category: string) => {
  const leaderboard = await LeaderboardModel.findOne({
    type: "category",
    category: category.toLowerCase(),
  });

  if (!leaderboard) {
    return {
      type: "category",
      category,
      providers: [],
      message: `No leaderboard data for ${category} yet`,
    };
  }

  return leaderboard;
};

// ─── Get all available categories ────────────────────────────────────────────
const getLeaderboardCategories = async () => {
  const categories = await LeaderboardModel.find({
    type: "category",
  }).select("category generatedAt");

  return categories;
};

export const leaderboardServices = {
  generateLeaderboard,
  getOverallLeaderboard,
  getCategoryLeaderboard,
  getLeaderboardCategories,
};
