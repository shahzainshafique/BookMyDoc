const Admin = require("../models/Admin.model");
const { signToken } = require("../middleware/auth");

exports.createAdmin = async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body;
    const admin = new Admin({ firstName, lastName, email, password });
    await admin.save();
    return res.status(201).send(admin);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send({ error: "Email already exists!" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).send({ error: error.message });
    }
    console.error("Error creating admin:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.loginAdmin = async (req, res) => {
  try {
    const admin = await Admin.findOne({ email: String(req.body.email || "") });
    if (!admin) {
      return res.status(401).send({ error: "Invalid email or password!" });
    }
    admin.comparePassword(String(req.body.password || ""), (err, isMatch) => {
      if (err || !isMatch) {
        return res.status(401).send({ error: "Invalid email or password!" });
      }
      const token = signToken(admin._id, "admin", "1h");
      return res
        .status(200)
        .send({ admin, token, expiresIn: "3600", userType: "admin" });
    });
  } catch (error) {
    console.error("Error logging in admin:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
