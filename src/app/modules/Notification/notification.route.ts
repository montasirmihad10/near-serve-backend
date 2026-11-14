import express from "express";
import { notificationControllers } from "./notification.controller";
import auth from "../../middlewares/auth";

const router = express.Router();

const guard = auth("customer", "provider", "admin", "super_admin");

// Static paths first — before /:id routes
router.get("/", guard, notificationControllers.getMyNotifications);
router.get("/unread-count", guard, notificationControllers.getUnreadCount);
router.patch("/read-all", guard, notificationControllers.markAllAsRead);
router.patch("/:id/read", guard, notificationControllers.markAsRead);

export const notificationRoutes = router;
