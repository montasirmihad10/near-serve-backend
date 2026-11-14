// backend/src/utils/receipt/generateReceipt.ts

import PDFDocument from "pdfkit";
import { sendFileToCloudinary } from "../sendImageToCloudinary";

export interface IReceiptData {
  receiptType: "customer_payment" | "provider_earnings" | "refund";
  transactionId: string;
  jobTitle: string;
  jobCategory: string;
  customerName: string;
  providerName: string;
  amount: number;
  commissionRate?: number;
  commissionAmount?: number;
  providerPayout?: number;
  refundAmount?: number;
  refundReason?: string;
  currency: string;
  date: string;
  jobId: string;
}

export const generateReceiptPDF = async (
  data: IReceiptData,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", async () => {
      try {
        const buffer = Buffer.concat(chunks);

        // upload to cloudinary as raw file
        const result = await sendFileToCloudinary(
          buffer,
          `receipt-${data.transactionId}.pdf`,
          "application/pdf",
        );

        resolve(result.secure_url);
      } catch (err) {
        reject(err);
      }
    });

    // ─── Header ───────────────────────────────────────────────────────────
    doc
      .fillColor("#1A1A2E")
      .fontSize(24)
      .font("Helvetica-Bold")
      .text("NEARSERVE", 50, 50);

    doc
      .fillColor("#6366F1")
      .fontSize(12)
      .font("Helvetica")
      .text("Local Services Marketplace", 50, 78);

    // receipt type title
    const titleMap = {
      customer_payment: "PAYMENT RECEIPT",
      provider_earnings: "EARNINGS RECEIPT",
      refund: "REFUND RECEIPT",
    };

    doc
      .fillColor("#1A1A2E")
      .fontSize(18)
      .font("Helvetica-Bold")
      .text(titleMap[data.receiptType], 350, 50, { align: "right" });

    // divider
    doc
      .moveTo(50, 110)
      .lineTo(545, 110)
      .strokeColor("#E0E0E0")
      .lineWidth(1)
      .stroke();

    // ─── Transaction info ─────────────────────────────────────────────────
    doc.moveDown(2);

    const addRow = (label: string, value: string, y: number) => {
      doc
        .fillColor("#777777")
        .fontSize(10)
        .font("Helvetica")
        .text(label, 50, y);

      doc
        .fillColor("#1A1A2E")
        .fontSize(10)
        .font("Helvetica-Bold")
        .text(value, 300, y, { align: "right", width: 245 });
    };

    let y = 130;
    const rowGap = 28;

    addRow("Transaction ID", data.transactionId, y);
    y += rowGap;
    addRow("Date", data.date, y);
    y += rowGap;
    addRow("Job Title", data.jobTitle, y);
    y += rowGap;
    addRow("Category", data.jobCategory, y);
    y += rowGap;
    addRow("Customer", data.customerName, y);
    y += rowGap;
    addRow("Provider", data.providerName, y);
    y += rowGap;

    // divider
    y += 10;
    doc
      .moveTo(50, y)
      .lineTo(545, y)
      .strokeColor("#E0E0E0")
      .lineWidth(0.5)
      .stroke();
    y += 20;

    // ─── Amount breakdown ─────────────────────────────────────────────────
    if (data.receiptType === "customer_payment") {
      addRow(
        "Amount Paid",
        `$${data.amount.toFixed(2)} ${data.currency.toUpperCase()}`,
        y,
      );
      y += rowGap;
      addRow("Status", "Payment Successful ✓", y);
    }

    if (data.receiptType === "provider_earnings") {
      addRow(
        "Gross Amount",
        `$${data.amount.toFixed(2)} ${data.currency.toUpperCase()}`,
        y,
      );
      y += rowGap;
      addRow(
        `Platform Commission (${data.commissionRate}%)`,
        `- $${(data.commissionAmount || 0).toFixed(2)}`,
        y,
      );
      y += rowGap;
      addRow(
        "Net Earnings",
        `$${(data.providerPayout || 0).toFixed(2)} ${data.currency.toUpperCase()}`,
        y,
      );
    }

    if (data.receiptType === "refund") {
      addRow(
        "Original Amount",
        `$${data.amount.toFixed(2)} ${data.currency.toUpperCase()}`,
        y,
      );
      y += rowGap;
      addRow(
        "Refund Amount",
        `$${(data.refundAmount || data.amount).toFixed(2)} ${data.currency.toUpperCase()}`,
        y,
      );
      y += rowGap;
      addRow("Reason", data.refundReason || "Refund issued", y);
    }

    y += 40;

    // ─── Total box ────────────────────────────────────────────────────────
    doc.rect(50, y, 495, 50).fillColor("#F8F8FF").fill();

    const totalLabel =
      data.receiptType === "customer_payment"
        ? "Total Paid"
        : data.receiptType === "provider_earnings"
          ? "You Received"
          : "Total Refunded";

    const totalAmount =
      data.receiptType === "provider_earnings"
        ? data.providerPayout || 0
        : data.receiptType === "refund"
          ? data.refundAmount || data.amount
          : data.amount;

    doc
      .fillColor("#1A1A2E")
      .fontSize(13)
      .font("Helvetica-Bold")
      .text(totalLabel, 70, y + 17);

    doc
      .fillColor("#6366F1")
      .fontSize(16)
      .font("Helvetica-Bold")
      .text(
        `$${totalAmount.toFixed(2)} ${data.currency.toUpperCase()}`,
        300,
        y + 14,
        { align: "right", width: 245 },
      );

    y += 70;

    // ─── Footer ───────────────────────────────────────────────────────────
    doc
      .moveTo(50, y)
      .lineTo(545, y)
      .strokeColor("#E0E0E0")
      .lineWidth(1)
      .stroke();

    doc
      .fillColor("#AAAAAA")
      .fontSize(9)
      .font("Helvetica")
      .text(
        "NearServe — This is an automated receipt. Please do not reply to this email.",
        50,
        y + 15,
        { align: "center", width: 495 },
      );

    doc.end();
  });
};
