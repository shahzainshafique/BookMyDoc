const mongoose = require("mongoose");

// One chat message between a doctor and a patient. `from` says which of the
// two wrote it; `readAt` is set when the other one opens the conversation.
const messageSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    from: { type: String, enum: ["doctor", "patient"], required: true },
    text: { type: String, required: true, maxlength: 2000 },
    readAt: { type: Date, default: null },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

messageSchema.index({ doctor: 1, patient: 1, createdAt: -1 });
messageSchema.index({ patient: 1, from: 1, readAt: 1 });
messageSchema.index({ doctor: 1, from: 1, readAt: 1 });

module.exports = mongoose.models.Message || mongoose.model("Message", messageSchema);
