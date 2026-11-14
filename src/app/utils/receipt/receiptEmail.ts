// backend/src/utils/receipt/receiptEmail.ts

export const receiptEmailTemplate = (
  recipientName: string,
  receiptType: "customer_payment" | "provider_earnings" | "refund",
  amount: number,
  currency: string,
  jobTitle: string,
  receiptUrl: string,
): string => {
  const subjectMap = {
    customer_payment: "Payment Successful",
    provider_earnings: "Payment Released to Your Account",
    refund: "Refund Processed",
  };

  const colorMap = {
    customer_payment: "#6366F1",
    provider_earnings: "#059669",
    refund: "#7C3AED",
  };

  const messageMap = {
    customer_payment: `Your payment of <strong>$${amount.toFixed(2)} ${currency.toUpperCase()}</strong> for <strong>${jobTitle}</strong> was successful. Your money is held securely in escrow until the job is completed.`,
    provider_earnings: `<strong>$${amount.toFixed(2)} ${currency.toUpperCase()}</strong> has been released to your Stripe account for completing <strong>${jobTitle}</strong>.`,
    refund: `A refund of <strong>$${amount.toFixed(2)} ${currency.toUpperCase()}</strong> has been processed for <strong>${jobTitle}</strong>. Funds typically arrive within 5-10 business days.`,
  };

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 8px; overflow: hidden; }
    .header { background: #1A1A2E; padding: 30px; text-align: center; }
    .header h1 { color: white; margin: 0; font-size: 22px; }
    .header p { color: ${colorMap[receiptType]}; margin: 5px 0 0; font-size: 13px; }
    .body { padding: 30px; }
    .body p { color: #444; font-size: 14px; line-height: 1.6; }
    .btn { display: inline-block; background: ${colorMap[receiptType]}; color: white; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; margin: 20px 0; }
    .footer { background: #f8f8f8; padding: 20px; text-align: center; }
    .footer p { color: #999; font-size: 11px; margin: 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>NearServe</h1>
      <p>${subjectMap[receiptType]}</p>
    </div>
    <div class="body">
      <p>Hi <strong>${recipientName}</strong>,</p>
      <p>${messageMap[receiptType]}</p>
      <p>Your full receipt is attached below. You can download and save it for your records.</p>
      <a href="${receiptUrl}" class="btn">Download Receipt (PDF)</a>
      <p style="color: #999; font-size: 12px;">If the button doesn't work, copy this link: ${receiptUrl}</p>
    </div>
    <div class="footer">
      <p>NearServe — Local Services Marketplace</p>
      <p>This is an automated email. Please do not reply.</p>
    </div>
  </div>
</body>
</html>
  `;
};
