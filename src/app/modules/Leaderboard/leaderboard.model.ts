// backend/src/modules/Leaderboard/leaderboard.model.ts

import { model, Schema } from "mongoose";

export interface ILeaderboard {
  type: "overall" | "category";
  category?: string;
  providers: {
    rank: number;
    providerId: string;
    userId: string;
    name: string;
    avatar?: string;
    trustScore: number;
    totalJobs: number;
    completionRate: number;
    avgRating: number;
    badge: "gold" | "silver" | "bronze" | "top10";
  }[];
  generatedAt: Date;
}

const leaderboardSchema = new Schema<ILeaderboard>(
  {
    type: {
      type: String,
      enum: ["overall", "category"],
      required: true,
    },
    category: {
      type: String,
      default: null,
    },
    providers: [
      {
        rank: Number,
        providerId: String,
        userId: String,
        name: String,
        avatar: String,
        trustScore: Number,
        totalJobs: Number,
        completionRate: Number,
        avgRating: Number,
        badge: {
          type: String,
          enum: ["gold", "silver", "bronze", "top10"],
        },
      },
    ],
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

leaderboardSchema.index({ type: 1, category: 1 }, { unique: true });

export const LeaderboardModel = model<ILeaderboard>(
  "Leaderboard",
  leaderboardSchema,
);
