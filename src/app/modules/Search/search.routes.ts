// backend/src/modules/Search/search.routes.ts

import express from "express";
import { searchControllers } from "./search.controller";

const router = express.Router();

// public — no auth needed
router.get("/providers", searchControllers.searchProviders);

export const searchRoutes = router;
