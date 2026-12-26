const nodemailer = require("nodemailer");

const isConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

// Sends one email: { to, subject, text, html }. Without SMTP settings the
// email is logged outside production and refused in production.
const send = async ({ to, subject, text, html }) => {
  if (!isConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev] email to ${to}: ${subject}\n${text}`);
      return;
    }
    throw new Error("Email delivery is not configured");
  }
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
};

module.exports = { send, isConfigured };
