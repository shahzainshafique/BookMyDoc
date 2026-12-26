const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const doctorSchema = mongoose.Schema({
  firstname: {
    type: String,
    required: true,
  },
  lastname: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  // false until the doctor confirms their email with a code. Accounts
  // created before verification existed have no value and count as verified,
  // so there is deliberately no default.
  isVerified: {
    type: Boolean,
  },
  // Demo accounts are wiped and recreated by the demo reset (demo/seed.js).
  isDemo: {
    type: Boolean,
    default: false,
  },
  profileImage:{
    type: String,
  },
  password: {
    type: String,
    required: true,
  },
  specialization: {
    type: String,
    required: true,
  },
  availableSlots: [
    {
      dayOfWeek: {
        type: String,
        required: true,
      },
      startTime: {
        type: String,
        required: true,
      },
      endTime: {
        type: String,
        required: true,
      },
    },
  ],
  appointments: [
    {
      appointmentId: {
        type: String,
        required: true, // Ensures every appointment has a unique identifier
      },
      patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Patient",
      },
      appointmentDate: {
        type: Date,
        required: true,
      },
      appointmentTime: {
        type: String,
        required: true,
      },
      appointmentLocation: {
        type: String,
        required: true,
      },
      appointmentStatus: {
        type: String,
        enum: ["pending", "cancelled", "completed", "rescheduled"],
        default: "pending",
      },
    },
  ],
  waitlist: [
    {
      patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Patient",
      },
      requestedDate: {
        type: Date,
        required: true,
      },
      requestedTime: {
        type: String,
        required: true,
      },
    },
  ],
});


doctorSchema.pre("save", function (next) {
  const doctor = this;

  if (!doctor.isModified("password")) return next();

  bcrypt.genSalt(10, function (err, salt) {
    if (err) return next(err);

    bcrypt.hash(doctor.password, salt, function (err, hash) {
      if (err) return next(err);
      doctor.password = hash;
      next();
    });
  });
});
doctorSchema.methods.comparePassword = function (candidatePassword, cb) {
  bcrypt.compare(candidatePassword, this.password, function (err, isMatch) {
    if (err) return cb(err);
    cb(null, isMatch);
  });
};
// Appointment ids are unique across doctors. The index only covers doctors
// that have appointments: a plain unique index counts every doctor with no
// appointments as the same missing value, so only one such doctor could exist.
doctorSchema.index(
  { "appointments.appointmentId": 1 },
  {
    unique: true,
    partialFilterExpression: { "appointments.appointmentId": { $exists: true } },
  }
);

// Never send the password hash back in API responses.
doctorSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});
module.exports = mongoose.model("Doctor", doctorSchema);
