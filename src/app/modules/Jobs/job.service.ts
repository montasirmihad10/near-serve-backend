import HttpStatus from "http-status";
import { Types } from "mongoose";
import { JwtPayload } from "../../interface/global";
import { JobModel } from "./job.model";
import AppError from "../../erros/AppError";
import QueryBuilder from "../../../builder/QueryBuilder";
import { IJob } from "./job.interface";
import { ProviderModel } from "../Providers/provider.model";
import { UserModel } from "../User/user.model";
import { ConversationModel } from "../Conversation/conversation.model";
import { sendNotification } from "../Notification/notification.utils";

const deactivateJobConversation = async (jobId: string | Types.ObjectId) => {
  await ConversationModel.updateMany(
    { jobId, isDeleted: false },
    { $set: { isActive: false } },
  );
};

// ─── Create Job (customer) ────────────────────────────────────────────────────
const createJob = async (user: JwtPayload, payload: Partial<IJob>) => {
  const customerId = new Types.ObjectId(user.user);

  // set expiry to 24 hours from now
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const job = await JobModel.create({
    ...payload,
    customerId,
    expiresAt,
  });

  const matchingProviders = await ProviderModel.find({
    categories: job.category,
    isApproved: true, // only approved providers
  });

  // notify each matching provider
  for (const provider of matchingProviders) {
    await sendNotification({
      recipientId: provider.userId,
      type: "new_job_posted",
      title: "New Job Available",
      message: `A new ${job.category} job has been posted near you. Budget: $${job.budget}`,
      data: {
        jobId: job._id.toString(),
        category: job.category,
        budget: job.budget,
      },
    });
  }

  return job;
};

// ─── Get My Jobs (customer) ───────────────────────────────────────────────────
const getMyJobs = async (user: JwtPayload, query: Record<string, unknown>) => {
  const customerId = new Types.ObjectId(user.user);

  const jobQuery = new QueryBuilder(
    JobModel.find({ customerId })
      .populate("selectedProvider", "userId categories trustScore")
      .populate("selectedBid", "price etaMinutes message status"),
    query,
  )
    .filter()
    .sort()
    .paginate()
    .fields();

  const meta = await jobQuery.countTotal();
  const result = await jobQuery.modelQuery;

  return { meta, result };
};

// ─── Get Job Feed (provider) ──────────────────────────────────────────────────
// shows open and bidding jobs matching provider categories and location
const getJobFeed = async (user: JwtPayload, query: Record<string, unknown>) => {
  const userId = new Types.ObjectId(user.user);

  const provider = await ProviderModel.findOne({ userId });
  if (!provider) {
    throw new AppError(HttpStatus.NOT_FOUND, "Provider profile not found");
  }

  if (!provider.categories.length) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      "Please set your categories first",
    );
  }

  // get provider location from user model
  const providerUser = await UserModel.findById(userId).select(
    "location isApproved",
  );

  if (!providerUser?.isApproved) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      "Your account is not approved yet",
    );
  }

  // normalize categories
  const normalizedCategories = provider.categories.map((c) => c.toLowerCase());

  // radius — default 20km, can pass ?radius=50
  const radiusKm = Number(query.radius) || 20;
  const radiusInMeters = radiusKm * 1000;

  const providerCoords = providerUser?.location?.coordinates;
  const hasLocation =
    providerCoords && !(providerCoords[0] === 0 && providerCoords[1] === 0);

  const baseFilter: Record<string, unknown> = {
    status: { $in: ["open", "bidding"] },
    category: { $in: normalizedCategories },
  };

  // Prefer $geoWithin over $near so countDocuments / skip+limit stay valid.
  if (hasLocation) {
    baseFilter.location = {
      $geoWithin: {
        $centerSphere: [providerCoords, radiusKm / 6378.1],
      },
    };
  }

  // Strip feed-only params so QueryBuilder.filter() doesn't treat them as fields
  const { radius: _radius, category: categoryParam, ...restQuery } = query;
  void _radius;
  void radiusInMeters;

  if (typeof categoryParam === "string" && categoryParam.trim()) {
    baseFilter.category = categoryParam.trim().toLowerCase();
  }

  const builder = new QueryBuilder(
    JobModel.find(baseFilter)
      .populate("customerId", "name avatar location")
      .lean(),
    restQuery,
  )
    .filter()
    .sort()
    .paginate()
    .fields();

  const meta = await builder.countTotal();
  const result = (await builder.modelQuery) as Array<Record<string, unknown>>;

  // Attach approximate distance for UI (km)
  const withDistance = result.map((job) => {
    const coords = (job.location as { coordinates?: [number, number] })
      ?.coordinates;
    if (!hasLocation || !coords) return { ...job, distanceKm: null };
    const [lng, lat] = coords;
    const [pLng, pLat] = providerCoords as [number, number];
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat - pLat);
    const dLng = toRad(lng - pLng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(pLat)) *
        Math.cos(toRad(lat)) *
        Math.sin(dLng / 2) ** 2;
    const distanceKm =
      Math.round(
        R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10,
      ) / 10;
    return { ...job, distanceKm };
  });

  return { meta, result: withDistance };
};

// ─── Get Job By ID ────────────────────────────────────────────────────────────
const getJobById = async (jobId: string) => {
  const job = await JobModel.findById(jobId)
    .populate("customerId", "name avatar phone location")
    .populate("selectedProvider", "userId categories trustScore totalJobs")
    .populate("selectedBid", "price etaMinutes message");

  if (!job) {
    throw new AppError(HttpStatus.NOT_FOUND, "Job not found");
  }

  return job;
};

// ─── Helper — update provider stats after job completion ─────────────────────
const updateProviderStats = async (providerId: Types.ObjectId) => {
  const completedJobs = await JobModel.countDocuments({
    selectedProvider: providerId,
    status: "completed",
  });

  const totalAcceptedJobs = await JobModel.countDocuments({
    selectedProvider: providerId,
    status: { $in: ["completed", "cancelled", "disputed"] },
  });

  const completionRate =
    totalAcceptedJobs > 0
      ? Math.round((completedJobs / totalAcceptedJobs) * 100)
      : 0;

  await ProviderModel.findByIdAndUpdate(
    providerId,
    {
      $set: { completionRate },
      $inc: { totalJobs: 1 },
    },
    { new: true },
  );
};

// ─── Update Job Status ────────────────────────────────────────────────────────
const updateJobStatus = async (
  user: JwtPayload,
  jobId: string,
  newStatus: IJob["status"],
) => {
  const job = await JobModel.findById(jobId);

  if (!job) {
    throw new AppError(HttpStatus.NOT_FOUND, "Job not found");
  }

  const currentStatus = job.status;
  const userId = user.user;
  const userRole = user.role;

  // ─── Validate transitions ──────────────────────────────────────────────────
  const allowedTransitions: Record<string, string[]> = {
    booked: ["in_progress"],
    in_progress: ["completed", "disputed"],
  };

  if (
    allowedTransitions[currentStatus as string] &&
    !allowedTransitions[currentStatus as string].includes(newStatus as string)
  ) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      `Cannot move job from ${currentStatus} to ${newStatus}`,
    );
  }

  // ─── Role based permission checks ─────────────────────────────────────────
  if (newStatus === "in_progress") {
    if (userRole !== "provider") {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        "Only provider can mark job as in progress",
      );
    }
    const provider = await ProviderModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (
      !provider ||
      !job.selectedProvider?.equals(provider._id as Types.ObjectId)
    ) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        "You are not the assigned provider for this job",
      );
    }
  }

  if (newStatus === "disputed") {
    if (userRole !== "customer") {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        "Only customer can raise a dispute",
      );
    }
    if (!job.customerId.equals(new Types.ObjectId(userId))) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        "You are not the owner of this job",
      );
    }
  }

  if (newStatus === "completed") {
    if (userRole === "customer") {
      if (!job.customerId.equals(new Types.ObjectId(userId))) {
        throw new AppError(
          HttpStatus.FORBIDDEN,
          "You are not the owner of this job",
        );
      }
    } else if (userRole === "provider") {
      const provider = await ProviderModel.findOne({
        userId: new Types.ObjectId(userId),
      });
      if (
        !provider ||
        !job.selectedProvider?.equals(provider._id as Types.ObjectId)
      ) {
        throw new AppError(
          HttpStatus.FORBIDDEN,
          "You are not the assigned provider for this job",
        );
      }
    } else {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        "Only customer or assigned provider can complete a job",
      );
    }
  }

  const updated = await JobModel.findByIdAndUpdate(
    jobId,
    { $set: { status: newStatus } },
    { new: true },
  );

  // after status update — notify relevant party
  if (newStatus === "in_progress") {
    await sendNotification({
      recipientId: job.customerId,
      type: "job_status_changed",
      title: "Provider is On The Way",
      message: `Your provider has started the job and is on their way.`,
      data: { jobId: jobId, status: "in_progress" },
    });
  }

  if (newStatus === "completed") {
    if (userRole === "customer") {
      const provider = await ProviderModel.findById(job.selectedProvider);
      if (provider) {
        await sendNotification({
          recipientId: provider.userId,
          type: "job_status_changed",
          title: "Job Completed",
          message: `The customer has marked the job as completed.`,
          data: { jobId: jobId, status: "completed" },
        });
      }
    } else {
      await sendNotification({
        recipientId: job.customerId,
        type: "job_status_changed",
        title: "Work finished — please approve",
        message: `Your provider marked the job complete. Review the work, then release payment.`,
        data: { jobId: jobId, status: "completed" },
      });
    }
    await deactivateJobConversation(jobId);
  }

  if (newStatus === "disputed") {
    const provider = await ProviderModel.findById(job.selectedProvider);
    if (provider) {
      await sendNotification({
        recipientId: provider.userId,
        type: "job_status_changed",
        title: "Dispute Raised",
        message: `The customer has raised a dispute for this job.`,
        data: { jobId: jobId, status: "disputed" },
      });
    }
    await deactivateJobConversation(jobId);
  }

  // ─── Update provider stats when job completed ──────────────────────────────
  if (newStatus === "completed" && job.selectedProvider) {
    await updateProviderStats(job.selectedProvider as Types.ObjectId);
  }

  return updated;
};

// ─── Cancel Job (customer) ────────────────────────────────────────────────────
const cancelJob = async (user: JwtPayload, jobId: string) => {
  const customerId = new Types.ObjectId(user.user);

  const job = await JobModel.findById(jobId);

  if (!job) {
    throw new AppError(HttpStatus.NOT_FOUND, "Job not found");
  }

  if (!job.customerId.equals(customerId)) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      "You are not the owner of this job",
    );
  }

  if (!["open", "bidding"].includes(job.status as string)) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      "Job cannot be cancelled at this stage. Please raise a dispute instead.",
    );
  }

  const updated = await JobModel.findByIdAndUpdate(
    jobId,
    { $set: { status: "cancelled" } },
    { new: true },
  );

  await deactivateJobConversation(jobId);

  return updated;
};

// ─── Get All Jobs (admin) ─────────────────────────────────────────────────────
const getAllJobs = async (query: Record<string, unknown>) => {
  const jobQuery = new QueryBuilder(
    JobModel.find()
      .populate("customerId", "name email avatar")
      .populate("selectedProvider", "userId trustScore"),
    query,
  )
    .filter()
    .sort()
    .paginate()
    .fields();

  const meta = await jobQuery.countTotal();
  const result = await jobQuery.modelQuery;

  return { meta, result };
};

export const jobServices = {
  createJob,
  getMyJobs,
  getJobFeed,
  getJobById,
  updateJobStatus,
  cancelJob,
  getAllJobs,
};
