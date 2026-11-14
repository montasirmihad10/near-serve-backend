import express from "express";
import { authControllers } from "./auth.controller";
import auth from "../../middlewares/auth";

const router = express.Router();

router.post("/resend-otp/:email", authControllers.resendOtp);
router.post("/login", authControllers.loginUser);
router.post(
  "/fcm-token",
  auth("admin", "super_admin", "customer", "provider"),
  authControllers.saveFcmToken,
);
router.post("/forget-password", authControllers.forgetPassword);
router.post(
  "/reset-password",
  auth("admin", "customer", "provider"),
  authControllers.resetPassword,
);
router.post("/verify-otp", authControllers.verifyOtp);
router.post(
  "/change-password",
  auth("admin", "customer", "provider"),
  authControllers.changePassword,
);
router.post("/refresh-token", authControllers.refreshToken);
router.post("/create", authControllers.createUser);

export const AuthRoutes = router;
