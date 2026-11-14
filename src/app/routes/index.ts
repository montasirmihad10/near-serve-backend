import { Router } from "express";
import { userRoutes } from "../modules/User/user.routes";
import { AuthRoutes } from "../modules/Auth/auth.route";
import { providerRoutes } from "../modules/Providers/provider.route";
import { adminRoutes } from "../modules/Admin/admin.route";
import { jobRoutes } from "../modules/Jobs/job.route";
import { bidRoutes } from "../modules/Bid/bid.route";
import { conversationRoutes } from "../modules/Conversation/conversation.route";
import { messageRoutes } from "../modules/Message/message.route";
import { reviewRoutes } from "../modules/Review/review.route";
import { paymentRoutes } from "../modules/Payment/payment.route";
import { aiRoutes } from "../modules/Ai/ai.route";
import { analyticsRoutes } from "../modules/Analytics/analytics.route";
import { notificationRoutes } from "../modules/Notification/notification.route";
import { leaderboardRoutes } from "../modules/Leaderboard/leaderboard.routes";
import { searchRoutes } from "../modules/Search/search.routes";
import { AboutRoutes } from "../modules/Settings/About/About.route";
import { PrivacyRoutes } from "../modules/Settings/privacy/Privacy.route";
import { TermsRoutes } from "../modules/Settings/Terms/Terms.route";

const router = Router();

const moduleRoutes = [
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/provider",
    route: providerRoutes,
  },
  {
    path: "/admin",
    route: adminRoutes,
  },
  {
    path: "/job",
    route: jobRoutes,
  },
  {
    path: "/bid",
    route: bidRoutes,
  },
  {
    path: "/conversation",
    route: conversationRoutes,
  },
  {
    path: "/message",
    route: messageRoutes,
  },
  {
    path: "/review",
    route: reviewRoutes,
  },
  {
    path: "/payment",
    route: paymentRoutes,
  },
  {
    path: "/ai",
    route: aiRoutes,
  },
  {
    path: "/analytics",
    route: analyticsRoutes,
  },
  {
    path: "/notifications",
    route: notificationRoutes,
  },
  {
    path: "/notification", // backward compatibility
    route: notificationRoutes,
  },
  {
    path: "/leaderboard",
    route: leaderboardRoutes,
  },
  {
    path: "/search",
    route: searchRoutes,
  },
  {
    path: "/settings/about",
    route: AboutRoutes,
  },
  {
    path: "/settings/privacy",
    route: PrivacyRoutes,
  },
  {
    path: "/settings/terms",
    route: TermsRoutes,
  },
  // backward compatibility aliases
  {
    path: "/about",
    route: AboutRoutes,
  },
  {
    path: "/privacy",
    route: PrivacyRoutes,
  },
  {
    path: "/term",
    route: TermsRoutes,
  },
];

moduleRoutes.forEach((route) => router.use(route.path, route?.route));

export default router;
