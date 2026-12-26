const AiUsage = require("../models/AiUsage.model");

const limitFrom = (name, fallback) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const bump = async (key, day, now) => {
  const doc = await AiUsage.findOneAndUpdate(
    { key, day },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000) } },
    { upsert: true, new: true }
  );
  return doc.count;
};

// Counts one AI call against today's limits for the account, its IP address
// and the whole app. Returns null when the call may go ahead, or the message
// to show when a limit is reached. Limits come from AI_ACCOUNT_DAILY_LIMIT
// (default 5), AI_IP_DAILY_LIMIT (default 10) and AI_DAILY_LIMIT (default 50).
const takeAiQuota = async ({ accountId, ip, now = new Date() }) => {
  const day = now.toISOString().slice(0, 10);
  if ((await bump("app", day, now)) > limitFrom("AI_DAILY_LIMIT", 50)) {
    return "The demo has reached today's limit for AI summaries. Try again tomorrow.";
  }
  if ((await bump(`account:${accountId}`, day, now)) > limitFrom("AI_ACCOUNT_DAILY_LIMIT", 5)) {
    return "You've reached today's limit for AI summaries. Try again tomorrow.";
  }
  if (ip && (await bump(`ip:${ip}`, day, now)) > limitFrom("AI_IP_DAILY_LIMIT", 10)) {
    return "You've reached today's limit for AI summaries. Try again tomorrow.";
  }
  return null;
};

module.exports = { takeAiQuota };
