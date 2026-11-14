import { Types } from "mongoose";
import { UserModel } from "../modules/User/user.model";
import { ProviderModel } from "../modules/Providers/provider.model";
import { JobModel } from "../modules/Jobs/job.model";
import { BidModel } from "../modules/Bid/bid.model";
import { ConversationModel } from "../modules/Conversation/conversation.model";
import { MessageModel } from "../modules/Message/message.model";
import { PaymentModel } from "../modules/Payment/payment.model";
import { ReviewModel } from "../modules/Review/review.model";
import { NotificationModel } from "../modules/Notification/notification.model";

const DHAKA: [number, number] = [90.4125, 23.8103];
const BANANI: [number, number] = [90.4043, 23.7937];
const GULSHAN: [number, number] = [90.4152, 23.7925];
const MIRPUR: [number, number] = [90.3654, 23.8223];
const DHANMONDI: [number, number] = [90.3742, 23.7461];

async function ensureUser(payload: {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: "customer" | "provider";
  location: { type: "Point"; coordinates: [number, number] };
}) {
  let user = await UserModel.findOne({ email: payload.email });
  if (!user) {
    user = await UserModel.create({
      ...payload,
      isVerified: true,
      isApproved: true,
    });
  } else {
    await UserModel.findByIdAndUpdate(user._id, {
      $set: {
        isVerified: true,
        isApproved: true,
        name: user.name || payload.name,
        phone: user.phone || payload.phone,
        location: user.location || payload.location,
      },
    });
    user = (await UserModel.findById(user._id))!;
  }
  return user;
}

async function ensureProvider(
  userId: Types.ObjectId,
  data: {
    categories: string[];
    bio: string;
    trustScore: number;
    completionRate: number;
    avgResponseTime: number;
    totalJobs: number;
  },
) {
  let provider = await ProviderModel.findOne({ userId });
  if (!provider) {
    provider = await ProviderModel.create({
      userId,
      ...data,
      description: data.bio,
      stripeAccountStatus: "active",
      localPayout: {
        acceptsCod: true,
        acceptsBkash: true,
        acceptsNagad: true,
        bkashNumber: "01711000002",
        nagadNumber: "01711000002",
      },
    });
  } else {
    await ProviderModel.findByIdAndUpdate(provider._id, {
      $set: {
        categories: data.categories,
        bio: provider.bio || data.bio,
        trustScore: provider.trustScore || data.trustScore,
        completionRate: provider.completionRate || data.completionRate,
        stripeAccountStatus: provider.stripeAccountStatus || "active",
        localPayout: provider.localPayout || {
          acceptsCod: true,
          acceptsBkash: true,
          acceptsNagad: true,
          bkashNumber: "01711000002",
          nagadNumber: "01711000002",
        },
      },
    });
    provider = (await ProviderModel.findById(provider._id))!;
  }
  return provider;
}

/**
 * Seeds a realistic marketplace demo once (idempotent).
 * Jobs/bids/chats/reviews/payments for Preview Customer + Provider.
 */
export const seedMarketplace = async () => {
  try {
    const customer = await UserModel.findOne({
      email: "customer@nearserve.com",
    });
    const providerUser = await UserModel.findOne({
      email: "provider@nearserve.com",
    });
    if (!customer || !providerUser) {
      console.log("Marketplace seed skipped — demo users missing");
      return;
    }

    const existingJobs = await JobModel.countDocuments({
      customerId: customer._id,
      title: { $in: ["Ceiling fan install — Banani", "Bathroom tile repair"] },
    });
    if (existingJobs > 0) {
      // Still ensure demo notifications exist (older DBs may have jobs but empty bell)
      const notifCount = await NotificationModel.countDocuments({
        recipient: { $in: [customer._id, providerUser._id] },
      });
      if (notifCount === 0) {
        const anyConv = await ConversationModel.findOne({
          customerId: customer._id,
          providerId: providerUser._id,
          isDeleted: false,
        }).select("_id jobId");
        await NotificationModel.insertMany([
          {
            recipient: customer._id,
            sender: providerUser._id,
            type: "message",
            title: "Welcome to NearServe messages",
            message:
              "Open Messages to chat about booked jobs. Payment stays protected until you approve.",
            data: {
              conversationId: anyConv?._id?.toString(),
              jobId: anyConv?.jobId?.toString(),
            },
            isRead: false,
          },
          {
            recipient: providerUser._id,
            sender: customer._id,
            type: "message",
            title: "Customer chats are ready",
            message:
              "When a bid is accepted, job chat appears here for scheduling and updates.",
            data: {
              conversationId: anyConv?._id?.toString(),
              jobId: anyConv?.jobId?.toString(),
            },
            isRead: false,
          },
        ]);
        console.log("Demo notifications backfilled");
      }
      console.log("Marketplace demo data already present — skip seed");
      return;
    }

    // Extra cast for richer feed / leaderboard
    const customer2 = await ensureUser({
      email: "customer2@nearserve.com",
      password: "123456",
      name: "Rahim Uddin",
      phone: "+8801711000011",
      role: "customer",
      location: { type: "Point", coordinates: MIRPUR },
    });
    const providerUser2 = await ensureUser({
      email: "provider2@nearserve.com",
      password: "123456",
      name: "Sadia Khan",
      phone: "+8801711000012",
      role: "provider",
      location: { type: "Point", coordinates: DHANMONDI },
    });
    const provider2 = await ensureProvider(providerUser2._id as Types.ObjectId, {
      categories: ["plumbing", "ac", "cleaning"],
      bio: "AC & plumbing specialist across Dhanmondi.",
      trustScore: 88,
      completionRate: 94,
      avgResponseTime: 18,
      totalJobs: 31,
    });

    const provider = await ensureProvider(providerUser._id as Types.ObjectId, {
      categories: ["plumbing", "electrical", "cleaning"],
      bio: "Verified neighborhood pro — fast response, fair pricing.",
      trustScore: 92,
      completionRate: 97,
      avgResponseTime: 12,
      totalJobs: 48,
    });

    const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);
    const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);
    const daysFromNow = (d: number) => new Date(Date.now() + d * 86400_000);

    // ─── Open job (feed) ────────────────────────────────────────────────────
    const openJob = await JobModel.create({
      customerId: customer2._id,
      title: "Kitchen faucet drip in Mirpur",
      description:
        "Faucet under the sink has been dripping for 2 days. Need a plumber who can come today or tomorrow morning.",
      category: "plumbing",
      budget: 2500,
      status: "open",
      scheduledAt: daysFromNow(1),
      location: { type: "Point", coordinates: MIRPUR },
      createdAt: hoursAgo(2),
    });

    // ─── Bidding job + pending bid from demo provider ───────────────────────
    const biddingJob = await JobModel.create({
      customerId: customer._id,
      title: "Ceiling fan install — Banani",
      description:
        "Need 2 ceiling fans installed in bedrooms. Wiring is ready. Prefer evening visit.",
      category: "electrical",
      budget: 4500,
      status: "bidding",
      scheduledAt: daysFromNow(2),
      location: { type: "Point", coordinates: BANANI },
      createdAt: hoursAgo(8),
    });

    await BidModel.create({
      jobId: biddingJob._id,
      providerId: provider._id,
      price: 4200,
      etaMinutes: 90,
      responseTimeMinutes: 14,
      message: "I can install both fans tomorrow evening with proper mounting.",
      status: "pending",
      isRead: false,
    });
    await BidModel.create({
      jobId: biddingJob._id,
      providerId: provider2._id,
      price: 3900,
      etaMinutes: 120,
      responseTimeMinutes: 22,
      message: "Available this week. Includes testing and cleanup.",
      status: "pending",
      isRead: false,
    });

    // ─── Booked job + accepted bid + conversation ───────────────────────────
    const bookedJob = await JobModel.create({
      customerId: customer._id,
      title: "Deep clean 2BHK apartment",
      description:
        "Full deep clean before moving in. Kitchen, baths, floors, windows.",
      category: "cleaning",
      budget: 6000,
      status: "booked",
      scheduledAt: daysFromNow(1),
      location: { type: "Point", coordinates: GULSHAN },
      selectedProvider: provider._id,
      createdAt: daysAgo(1),
    });

    const bookedBid = await BidModel.create({
      jobId: bookedJob._id,
      providerId: provider._id,
      price: 5500,
      etaMinutes: 180,
      message: "Includes eco-friendly supplies and a 2-person crew.",
      status: "accepted",
      isRead: true,
    });
    await JobModel.findByIdAndUpdate(bookedJob._id, {
      $set: { selectedBid: bookedBid._id },
    });

    const bookedConv = await ConversationModel.create({
      jobId: bookedJob._id,
      customerId: customer._id,
      providerId: providerUser._id, // User id
      lastMessage: "See you tomorrow at 10am!",
      lastMessageAt: hoursAgo(3),
      isActive: true,
    });
    await MessageModel.create([
      {
        conversationId: bookedConv._id,
        senderId: customer._id,
        content: "Conversation started for Deep clean 2BHK apartment",
        messageType: "system",
        isRead: true,
      },
      {
        conversationId: bookedConv._id,
        senderId: customer._id,
        content: "Hi Alex — building gate code is 4521. Please bring shoe covers.",
        messageType: "text",
        isRead: true,
      },
      {
        conversationId: bookedConv._id,
        senderId: providerUser._id,
        content: "See you tomorrow at 10am!",
        messageType: "text",
        isRead: false,
      },
    ]);

    await PaymentModel.create({
      jobId: bookedJob._id,
      customerId: customer._id,
      providerId: provider._id,
      method: "bkash",
      payerWallet: "01711000001",
      localReference: "SEED-BKASH-BOOKED",
      amount: 5500,
      currency: "bdt",
      status: "authorized",
      commissionRate: 10,
      commissionAmount: 550,
      providerPayout: 4950,
    });

    // ─── In progress ────────────────────────────────────────────────────────
    const activeJob = await JobModel.create({
      customerId: customer._id,
      title: "Bathroom tile repair",
      description: "Loose tiles near shower. Need re-grouting and seal.",
      category: "plumbing",
      budget: 8000,
      status: "in_progress",
      scheduledAt: hoursAgo(2),
      location: { type: "Point", coordinates: DHAKA },
      selectedProvider: provider._id,
      createdAt: daysAgo(2),
    });
    const activeBid = await BidModel.create({
      jobId: activeJob._id,
      providerId: provider._id,
      price: 7500,
      etaMinutes: 240,
      message: "On site with materials.",
      status: "accepted",
      isRead: true,
    });
    await JobModel.findByIdAndUpdate(activeJob._id, {
      $set: { selectedBid: activeBid._id },
    });
    const activeConv = await ConversationModel.create({
      jobId: activeJob._id,
      customerId: customer._id,
      providerId: providerUser._id,
      lastMessage: "Almost done with the grout — drying now.",
      lastMessageAt: hoursAgo(1),
      isActive: true,
    });
    await MessageModel.create([
      {
        conversationId: activeConv._id,
        senderId: providerUser._id,
        content: "I've started the bathroom tile repair.",
        messageType: "text",
        isRead: true,
      },
      {
        conversationId: activeConv._id,
        senderId: providerUser._id,
        content: "Almost done with the grout — drying now.",
        messageType: "text",
        isRead: false,
      },
    ]);
    await PaymentModel.create({
      jobId: activeJob._id,
      customerId: customer._id,
      providerId: provider._id,
      method: "stripe",
      stripePaymentIntentId: `pi_seed_active_${activeJob._id}`,
      amount: 7500,
      currency: "bdt",
      status: "authorized",
      commissionRate: 10,
      commissionAmount: 750,
      providerPayout: 6750,
    });

    // ─── Completed + review + captured payment ──────────────────────────────
    const doneJob = await JobModel.create({
      customerId: customer._id,
      title: "AC servicing — living room",
      description: "Annual service + gas check for 1.5 ton split AC.",
      category: "cleaning",
      budget: 3500,
      status: "completed",
      scheduledAt: daysAgo(5),
      location: { type: "Point", coordinates: BANANI },
      selectedProvider: provider._id,
      createdAt: daysAgo(6),
    });
    const doneBid = await BidModel.create({
      jobId: doneJob._id,
      providerId: provider._id,
      price: 3200,
      etaMinutes: 90,
      message: "Includes filter wash and performance check.",
      status: "accepted",
      isRead: true,
    });
    await JobModel.findByIdAndUpdate(doneJob._id, {
      $set: { selectedBid: doneBid._id },
    });
    await PaymentModel.create({
      jobId: doneJob._id,
      customerId: customer._id,
      providerId: provider._id,
      method: "cod",
      localReference: "SEED-COD-DONE",
      amount: 3200,
      currency: "bdt",
      status: "captured",
      commissionRate: 10,
      commissionAmount: 320,
      providerPayout: 2880,
      capturedAt: daysAgo(4),
    });
    await ReviewModel.create({
      jobId: doneJob._id,
      customerId: customer._id,
      providerId: provider._id,
      rating: 5,
      comment: "Showed up on time, AC feels brand new. Highly recommend!",
      providerReply: "Thanks Maya — glad you're comfortable again!",
    });

    // Feed filler from customer2 for provider2 area
    await JobModel.create({
      customerId: customer._id,
      title: "Switchboard sparking — urgent",
      description: "Main switchboard sparks when turning on kitchen lights.",
      category: "electrical",
      budget: 5000,
      status: "open",
      scheduledAt: daysFromNow(0.5),
      location: { type: "Point", coordinates: DHANMONDI },
      createdAt: hoursAgo(1),
    });

    // Touch open job so provider feed has variety
    void openJob;

    await NotificationModel.insertMany([
      {
        recipient: customer._id,
        sender: providerUser._id,
        type: "bid_accepted",
        title: "Provider update on bathroom tile repair",
        message: "Alex Rivera sent a message about your in-progress job.",
        data: {
          jobId: String(activeJob._id),
          conversationId: String(activeConv._id),
        },
        isRead: false,
      },
      {
        recipient: customer._id,
        sender: providerUser._id,
        type: "job_status_changed",
        title: "Deep clean is booked",
        message: "Your cleaning job is confirmed — chat is open for access notes.",
        data: {
          jobId: String(bookedJob._id),
          conversationId: String(bookedConv._id),
        },
        isRead: false,
      },
      {
        recipient: providerUser._id,
        sender: customer._id,
        type: "bid_accepted",
        title: "You got the deep clean job",
        message: "Maya Chen accepted your bid. Open chat to coordinate arrival.",
        data: {
          jobId: String(bookedJob._id),
          conversationId: String(bookedConv._id),
        },
        isRead: false,
      },
      {
        recipient: providerUser._id,
        sender: customer._id,
        type: "new_job_posted",
        title: "New electrical job nearby",
        message: "Switchboard sparking — urgent is open in your categories.",
        data: {},
        isRead: true,
      },
      {
        recipient: providerUser._id,
        sender: customer._id,
        type: "message",
        title: "New message from Maya Chen",
        message: "Hi Alex — building gate code is 4521. Please bring shoe covers.",
        data: {
          jobId: String(bookedJob._id),
          conversationId: String(bookedConv._id),
        },
        isRead: false,
      },
    ]);

    console.log(
      "Marketplace seeded: open/bidding/booked/in_progress/completed + chats + payments + review + notifications",
    );
  } catch (error) {
    console.error("Marketplace seed error:", error);
  }
};

export default seedMarketplace;
