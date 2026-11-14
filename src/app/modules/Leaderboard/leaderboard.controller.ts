// backend/src/modules/Leaderboard/leaderboard.controller.ts

import HttpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { leaderboardServices } from "./leaderboard.service";

const getOverallLeaderboard = catchAsync(async (req, res) => {
  const result = await leaderboardServices.getOverallLeaderboard();
  sendResponse(res, {
    statusCode: HttpStatus.OK,
    success: true,
    message: "Overall leaderboard retrieved",
    data: result,
  });
});

const getCategoryLeaderboard = catchAsync(async (req, res) => {
  const result = await leaderboardServices.getCategoryLeaderboard(
    req.params.category,
  );
  sendResponse(res, {
    statusCode: HttpStatus.OK,
    success: true,
    message: "Category leaderboard retrieved",
    data: result,
  });
});

const getLeaderboardCategories = catchAsync(async (req, res) => {
  const result = await leaderboardServices.getLeaderboardCategories();
  sendResponse(res, {
    statusCode: HttpStatus.OK,
    success: true,
    message: "Leaderboard categories retrieved",
    data: result,
  });
});

const generateLeaderboard = catchAsync(async (req, res) => {
  const result = await leaderboardServices.generateLeaderboard();
  sendResponse(res, {
    statusCode: HttpStatus.OK,
    success: true,
    message: "Leaderboard generated successfully",
    data: result,
  });
});

export const leaderboardControllers = {
  getOverallLeaderboard,
  getCategoryLeaderboard,
  getLeaderboardCategories,
  generateLeaderboard,
};
