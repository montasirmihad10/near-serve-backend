// backend/src/modules/Search/search.controller.ts

import HttpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { searchServices } from "./search.service";

const searchProviders = catchAsync(async (req, res) => {
  const {
    latitude,
    longitude,
    radius,
    category,
    minTrustScore,
    maxBudget,
    sortBy,
    page,
    limit,
  } = req.query;

  const result = await searchServices.searchProviders({
    latitude: parseFloat(latitude as string),
    longitude: parseFloat(longitude as string),
    radiusKm: radius ? parseFloat(radius as string) : 20,
    category: category as string,
    minTrustScore: minTrustScore ? parseFloat(minTrustScore as string) : 0,
    maxBudget: maxBudget ? parseFloat(maxBudget as string) : undefined,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sortBy: (sortBy as any) || "nearest",
    page: page ? parseInt(page as string) : 1,
    limit: limit ? parseInt(limit as string) : 10,
  });

  sendResponse(res, {
    statusCode: HttpStatus.OK,
    success: true,
    message: "Providers found",
    data: result,
  });
});

export const searchControllers = { searchProviders };
