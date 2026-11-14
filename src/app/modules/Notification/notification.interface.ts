import { Types } from "mongoose";

export type TNotificationType =
  | "user_registration"
  | "new_bid"
  | "bid_accepted"
  | "bid_rejected"
  | "bid_withdrawn"
  | "job_status_changed"
  | "new_job_posted"
  | "payment_captured"
  | "payment_refunded"
  | "provider_approved"
  | "provider_blocked"
  | "user_blocked"
  | "user_unblocked"
  | "message"
  | "system"
  | "alert"
  | "account"
  | "general";

export interface INotification {
  _id?: Types.ObjectId;
  sender?: Types.ObjectId | null;
  recipient: Types.ObjectId;
  type: TNotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface SendNotificationPayload {
  recipientId: Types.ObjectId | string;
  senderId?: Types.ObjectId | string | null;
  type?: TNotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}
