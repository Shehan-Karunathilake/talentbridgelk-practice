import nodemailer from "nodemailer";

// Gmail SMTP transporter
const transporter = nodemailer.createTransport({
  service: "gmail",

  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Send notification without interrupting main operations.
export async function sendEmail(to, subject, text) {
  // Email notifications are optional.
  if (
    !process.env.EMAIL_USER ||
    !process.env.EMAIL_PASS ||
    !to
  ) {
    return;
  }

  try {
    await transporter.sendMail({
      from: `"TalentBridge LK" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
  } catch {
    // Avoid exposing confidential SMTP information.
    console.error(
      "Email notification failed. Check SMTP configuration."
    );
  }
}