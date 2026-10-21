import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Email යැවීම අසාර්ථක වුවත් ප්‍රධාන ක්‍රියාවලිය (Apply) නොකඩන ලෙස
export async function sendEmail(to, subject, text) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !to) return;

  try {
    await transporter.sendMail({
      from: `"TalentBridge LK" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
  } catch (error) {
    console.error("Email failed:", error.message);
  }
}