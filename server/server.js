require("dotenv").config();

const { connectDb } = require("./config/connectDb");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Add it to server/.env before starting.");
  process.exit(1);
}

const app = require("./app");

//mongoDB connection
connectDb();
app.listen(process.env.PORT, () => console.log(`App listening on ${process.env.PORT}!`));
