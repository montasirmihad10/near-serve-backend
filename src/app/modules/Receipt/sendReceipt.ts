/* eslint-disable @typescript-eslint/no-explicit-any */
// backend/src/utils/receipt/sendReceipt.ts

import { Types } from "mongoose";
import { PaymentModel } from "../Payment/payment.model";
import { sendEmail } from "../../utils/sendEmail";
import { receiptEmailTemplate } from "../../utils/receipt/receiptEmail";
import { generateReceiptPDF } from "../../utils/receipt/generateReceipt";

// ─── Send customer payment receipt ───────────────────────────────────────────
export const sendCustomerReceipt = async (paymentId: Types.ObjectId) => {
  try {
    const payment = await PaymentModel.findById(paymentId)
      .populate("jobId", "title category")
      .populate("customerId", "name email")
      .populate({
        path: "providerId",
        populate: { path: "userId", select: "name" },
      });

    if (!payment) return;

    const customer = payment.customerId as any;
    const job = payment.jobId as any;
    const providerUser = (payment.providerId as any)?.userId;

    const date = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    // generate PDF and upload to cloudinary
    const receiptUrl = await generateReceiptPDF({
      receiptType: "customer_payment",
      transactionId:
        payment.stripePaymentIntentId ||
        payment.localReference ||
        payment._id?.toString() ||
        "local-payment",
      jobTitle: job?.title || "Service Job",
      jobCategory: job?.category || "General",
      customerName: customer?.name || "Customer",
      providerName: providerUser?.name || "Provider",
      amount: payment.amount,
      currency: payment.currency || "usd",
      date,
      jobId: payment.jobId.toString(),
    });

    // save receipt URL to payment
    await PaymentModel.findByIdAndUpdate(
      paymentId,
      { $set: { receiptUrl } },
      { new: true },
    );

    // send email
    await sendEmail(
      customer.email,
      `Payment Receipt — ${job?.title}`,
      receiptEmailTemplate(
        customer.name,
        "customer_payment",
        payment.amount,
        payment.currency || "usd",
        job?.title || "Service Job",
        receiptUrl,
      ),
    );
  } catch (err) {
    console.log("Customer receipt failed:", err);
  }
};

// ─── Send provider earnings receipt ──────────────────────────────────────────
export const sendProviderReceipt = async (paymentId: Types.ObjectId) => {
  try {
    const payment = await PaymentModel.findById(paymentId)
      .populate("jobId", "title category")
      .populate("customerId", "name")
      .populate({
        path: "providerId",
        populate: { path: "userId", select: "name email" },
      });

    if (!payment) return;

    const job = payment.jobId as any;
    const customer = payment.customerId as any;
    const providerUser = (payment.providerId as any)?.userId;

    if (!providerUser?.email) return;

    const date = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const receiptUrl = await generateReceiptPDF({
      receiptType: "provider_earnings",
      transactionId:
        payment.stripePaymentIntentId ||
        payment.localReference ||
        payment._id?.toString() ||
        "local-payment",
      jobTitle: job?.title || "Service Job",
      jobCategory: job?.category || "General",
      customerName: customer?.name || "Customer",
      providerName: providerUser?.name || "Provider",
      amount: payment.amount,
      commissionRate: payment.commissionRate || 10,
      commissionAmount: payment.commissionAmount || 0,
      providerPayout: payment.providerPayout || 0,
      currency: payment.currency || "usd",
      date,
      jobId: payment.jobId.toString(),
    });

    await sendEmail(
      providerUser.email,
      `Earnings Receipt — ${job?.title}`,
      receiptEmailTemplate(
        providerUser.name,
        "provider_earnings",
        payment.providerPayout || 0,
        payment.currency || "usd",
        job?.title || "Service Job",
        receiptUrl,
      ),
    );
  } catch (err) {
    console.log("Provider receipt failed:", err);
  }
};

// ─── Send refund receipt ──────────────────────────────────────────────────────
export const sendRefundReceipt = async (
  paymentId: Types.ObjectId,
  refundAmount: number,
  refundReason: string,
) => {
  try {
    const payment = await PaymentModel.findById(paymentId)
      .populate("jobId", "title category")
      .populate("customerId", "name email");

    if (!payment) return;

    const customer = payment.customerId as any;
    const job = payment.jobId as any;

    const date = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const receiptUrl = await generateReceiptPDF({
      receiptType: "refund",
      transactionId:
        payment.stripePaymentIntentId ||
        payment.localReference ||
        payment._id?.toString() ||
        "local-payment",
      jobTitle: job?.title || "Service Job",
      jobCategory: job?.category || "General",
      customerName: customer?.name || "Customer",
      providerName: "Provider",
      amount: payment.amount,
      refundAmount,
      refundReason,
      currency: payment.currency || "usd",
      date,
      jobId: payment.jobId.toString(),
    });

    await sendEmail(
      customer.email,
      `Refund Receipt — ${job?.title}`,
      receiptEmailTemplate(
        customer.name,
        "refund",
        refundAmount,
        payment.currency || "usd",
        job?.title || "Service Job",
        receiptUrl,
      ),
    );
  } catch (err) {
    console.log("Refund receipt failed:", err);
  }
};
