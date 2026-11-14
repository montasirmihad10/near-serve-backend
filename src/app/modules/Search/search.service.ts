// backend/src/modules/Search/search.service.ts

import { ProviderModel } from "../Providers/provider.model";
import { UserModel } from "../User/user.model";
import AppError from "../../erros/AppError";
import HttpStatus from "http-status";
import { SortOrder } from "mongoose";

interface ISearchParams {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  category?: string;
  minTrustScore?: number;
  maxBudget?: number;
  sortBy?: "nearest" | "trust_score" | "most_jobs" | "completion_rate";
  page?: number;
  limit?: number;
}

const searchProviders = async (params: ISearchParams) => {
  const {
    latitude,
    longitude,
    radiusKm = 20,
    category,
    minTrustScore = 0,
    sortBy = "nearest",
    page = 1,
    limit = 10,
  } = params;

  if (!latitude || !longitude) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      "Latitude and longitude are required",
    );
  }

  const radiusInMeters = radiusKm * 1000;
  const skip = (page - 1) * limit;

  // ─── Step 1 — find users within radius using $geoNear ─────────────────
  const nearbyUsers = await UserModel.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [longitude, latitude],
        },
        distanceField: "distanceInMeters",
        maxDistance: radiusInMeters,
        spherical: true,
        query: {
          role: "provider",
          isApproved: true,
          isAvailable: true,
          isDeleted: false,
        },
      },
    },
    {
      $addFields: {
        distanceKm: {
          $round: [{ $divide: ["$distanceInMeters", 1000] }, 1],
        },
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        avatar: 1,
        phone: 1,
        location: 1,
        distanceKm: 1,
        distanceInMeters: 1,
      },
    },
  ]);

  if (nearbyUsers.length === 0) {
    return {
      results: [],
      total: 0,
      page,
      totalPages: 0,
      message: `No providers found within ${radiusKm}km`,
    };
  }

  const nearbyUserIds = nearbyUsers.map((u) => u._id);

  // create a map for quick distance lookup
  const distanceMap = new Map(
    nearbyUsers.map((u) => [u._id.toString(), u.distanceKm]),
  );

  const avatarMap = new Map(
    nearbyUsers.map((u) => [
      u._id.toString(),
      {
        name: u.name,
        avatar: u.avatar,
        phone: u.phone,
      },
    ]),
  );

  // ─── Step 2 — find providers matching those users + filters ───────────
  const providerFilter: Record<string, unknown> = {
    userId: { $in: nearbyUserIds },
    isApproved: true,
    isAvailable: true,
    trustScore: { $gte: minTrustScore },
  };

  if (category) {
    providerFilter.categories = {
      $in: [category.toLowerCase()],
    };
  }

  // ─── Step 3 — sort logic ──────────────────────────────────────────────
  const sortMap: Record<string, Record<string, SortOrder>> = {
    trust_score: { trustScore: -1 },
    most_jobs: { totalJobs: -1 },
    completion_rate: { completionRate: -1 },
    nearest: { trustScore: -1 }, // nearest sorted by distance after
  };

  const mongoSort: Record<string, SortOrder> = sortMap[sortBy] || {
    trustScore: -1,
  };

  const [providers, total] = await Promise.all([
    ProviderModel.find(providerFilter)
      .sort(mongoSort)
      .skip(skip)
      .limit(limit)
      .select(
        "userId categories bio trustScore completionRate avgResponseTime totalJobs portfolio subscriptionTier",
      ),
    ProviderModel.countDocuments(providerFilter),
  ]);

  // ─── Step 4 — attach distance and user info to each provider ──────────
  let results = providers.map((provider) => {
    const userIdStr = provider.userId.toString();
    return {
      ...provider.toObject(),
      user: avatarMap.get(userIdStr) || null,
      distanceKm: distanceMap.get(userIdStr) || null,
    };
  });

  // if sortBy nearest — sort by distance after
  if (sortBy === "nearest") {
    results = results.sort(
      (a, b) => (a.distanceKm || 999) - (b.distanceKm || 999),
    );
  }

  return {
    results,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    radiusKm,
    sortBy,
  };
};

export const searchServices = { searchProviders };
