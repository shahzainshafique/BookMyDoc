// Replaces the demo accounts with fresh ones. Usage: npm run seed
require("dotenv").config();
const mongoose = require("mongoose");
const { resetDemo } = require("../demo/seed");

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Seeded demo data:", await resetDemo());
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exit(1);
  }
})();
