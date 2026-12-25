const mongoose = require("mongoose");
const { fixIndexes } = require("./fixIndexes");

exports.connectDb = async () => {
  const uri = process.env.MONGODB_URI;
  try {
    await mongoose.connect(uri);
    console.log("MongoDB Database connected successfully!");
  } catch (error) {
    console.log("MongoDB connection failure!", error);
    return false;
  }

  try {
    const fixed = await fixIndexes();
    if (fixed.length) {
      console.log(`Updated database indexes: ${fixed.join(", ")}`);
    }
  } catch (error) {
    console.error("Could not update database indexes:", error);
  }
  return true;
};
