require("dotenv").config();

const { connectDb } = require("./config/connectDb");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Add it to server/.env before starting.");
  process.exit(1);
}

const app = require("./app");
const { startDemoMode } = require("./demo/startup");

//mongoDB connection
connectDb().then((connected) => {
  if (!connected) return;
  startDemoMode().catch((error) => console.error("Could not start demo mode:", error));
});
app.listen(process.env.PORT, () => console.log(`App listening on ${process.env.PORT}!`));
