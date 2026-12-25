const Doctor = require("../models/Doctors.model");
const OTP = require("../models/Otp.model");

const APPOINTMENT_ID_INDEX = "appointments.appointmentId_1";
const OTP_TTL_INDEX = "createdAt_1";
const OTP_TTL_SECONDS = 300;

const listIndexes = async (model) => {
  try {
    return await model.collection.indexes();
  } catch (error) {
    // The collection does not exist yet: nothing to fix.
    if (error.codeName === "NamespaceNotFound" || error.code === 26) return [];
    throw error;
  }
};

// Brings indexes created by older versions of the app up to date. Mongoose
// will not replace an existing index whose options changed, so these are
// fixed here, once, on startup. Safe to run on every start.
const fixIndexes = async () => {
  const fixed = [];

  // Old: a plain unique index, which let only one doctor have no
  // appointments. New: a partial unique index.
  const doctorIndexes = await listIndexes(Doctor);
  const appointmentIdIndex = doctorIndexes.find((i) => i.name === APPOINTMENT_ID_INDEX);
  if (appointmentIdIndex && !appointmentIdIndex.partialFilterExpression) {
    await Doctor.collection.dropIndex(APPOINTMENT_ID_INDEX);
    fixed.push("doctors appointment id index");
  }
  await Doctor.createIndexes();

  // Old: OTP codes expired after 10 seconds. New: 5 minutes. A TTL can be
  // changed in place, so the index is not dropped.
  const otpIndexes = await listIndexes(OTP);
  const ttlIndex = otpIndexes.find((i) => i.name === OTP_TTL_INDEX);
  if (ttlIndex && ttlIndex.expireAfterSeconds !== OTP_TTL_SECONDS) {
    await OTP.db.db.command({
      collMod: OTP.collection.collectionName,
      index: { name: OTP_TTL_INDEX, expireAfterSeconds: OTP_TTL_SECONDS },
    });
    fixed.push("OTP expiry index");
  }
  await OTP.createIndexes();

  return fixed;
};

module.exports = { fixIndexes };
