const mongoose = require("mongoose");

// One counter per key (an account, an IP address, or the whole app) per UTC
// day. Old counters expire on their own.
const aiUsageSchema = new mongoose.Schema({
  key: { type: String, required: true },
  day: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
aiUsageSchema.index({ key: 1, day: 1 }, { unique: true });
aiUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("AiUsage", aiUsageSchema);
