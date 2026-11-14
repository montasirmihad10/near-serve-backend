import HttpStatus from "http-status";
import { Types } from "mongoose";
import { JwtPayload } from "../../interface/global";
import { ConversationModel } from "./conversation.model";
import { MessageModel } from "../Message/message.model";
import AppError from "../../erros/AppError";
import QueryBuilder from "../../../builder/QueryBuilder";

const getMyConversations = async (
  user: JwtPayload,
  query: Record<string, unknown>,
) => {
  const userId = new Types.ObjectId(user.user);
  const userRole = user.role;

  const filter: Record<string, unknown> = {
    isDeleted: false,
    ...(userRole === "customer"
      ? { customerId: userId }
      : { providerId: userId }),
  };

  const conversationQuery = new QueryBuilder(
    ConversationModel.find(filter)
      .populate("customerId", "name profileImage phone")
      .populate("providerId", "name profileImage phone")
      .populate("jobId", "title category status scheduledAt budget"),
    query,
  )
    .filter()
    .sort()
    .paginate()
    .fields();

  const meta = await conversationQuery.countTotal();
  const result = await conversationQuery.modelQuery;

  const withUnread = await Promise.all(
    result.map(async (conv) => {
      const unreadCount = await MessageModel.countDocuments({
        conversationId: conv._id,
        senderId: { $ne: userId },
        isRead: false,
        isDeleted: false,
        messageType: { $ne: "system" },
      });
      return {
        ...(typeof conv.toObject === "function" ? conv.toObject() : conv),
        unreadCount,
      };
    }),
  );

  return { meta, result: withUnread };
};

const getConversationById = async (
  user: JwtPayload,
  conversationId: string,
) => {
  const userId = new Types.ObjectId(user.user);

  const conversation = await ConversationModel.findById(conversationId)
    .populate("customerId", "name profileImage phone")
    .populate("providerId", "name profileImage phone")
    .populate("jobId", "title category status budget scheduledAt location");

  if (!conversation || conversation.isDeleted) {
    throw new AppError(HttpStatus.NOT_FOUND, "Conversation not found");
  }

  const customerId =
    (conversation.customerId as any)?._id || conversation.customerId;
  const providerId =
    (conversation.providerId as any)?._id || conversation.providerId;

  const isParticipant =
    customerId.equals(userId) || providerId.equals(userId);

  if (!isParticipant) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      "You are not part of this conversation",
    );
  }

  const unreadCount = await MessageModel.countDocuments({
    conversationId: conversation._id,
    senderId: { $ne: userId },
    isRead: false,
    isDeleted: false,
    messageType: { $ne: "system" },
  });

  return {
    ...(typeof conversation.toObject === "function"
      ? conversation.toObject()
      : conversation),
    unreadCount,
  };
};

const getConversationByJobId = async (user: JwtPayload, jobId: string) => {
  const userId = new Types.ObjectId(user.user);

  const conversation = await ConversationModel.findOne({
    jobId: new Types.ObjectId(jobId),
    isDeleted: false,
  })
    .populate("customerId", "name profileImage phone")
    .populate("providerId", "name profileImage phone")
    .populate("jobId", "title category status budget scheduledAt location");

  if (!conversation) {
    throw new AppError(HttpStatus.NOT_FOUND, "Conversation not found for job");
  }

  const customerId =
    (conversation.customerId as any)?._id || conversation.customerId;
  const providerId =
    (conversation.providerId as any)?._id || conversation.providerId;

  const isParticipant =
    customerId.equals(userId) || providerId.equals(userId);

  if (!isParticipant) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      "You are not part of this conversation",
    );
  }

  return conversation;
};

const deleteConversation = async (user: JwtPayload, conversationId: string) => {
  const userId = new Types.ObjectId(user.user);

  const conversation = await ConversationModel.findById(conversationId);

  if (!conversation || conversation.isDeleted) {
    throw new AppError(HttpStatus.NOT_FOUND, "Conversation not found");
  }

  const isParticipant =
    conversation.customerId.equals(userId) ||
    conversation.providerId.equals(userId);

  if (!isParticipant) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      "You are not part of this conversation",
    );
  }

  await ConversationModel.findByIdAndUpdate(
    conversationId,
    { $set: { isDeleted: true, isActive: false } },
    { new: true },
  );

  return null;
};

export const conversationServices = {
  getMyConversations,
  getConversationById,
  getConversationByJobId,
  deleteConversation,
};
