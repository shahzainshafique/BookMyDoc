const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
  require("dotenv").config();
}

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
};

// Issue a token that carries the account's role, so routes can check it.
exports.signToken = (id, role, expiresIn) =>
  jwt.sign({ id: id.toString(), role }, getSecret(), { expiresIn });

exports.verifyToken = (req, res, next) => {
  const header = req.header("Authorization");
  if (!header) {
    return res.status(401).send({ error: "Access Denied! No token provided!" });
  }
  // Accept both a bare token and "Bearer <token>".
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  try {
    const verified = jwt.verify(token, getSecret());
    if (!verified.id || !verified.role) {
      return res.status(401).send({ error: "Invalid Token" });
    }
    req.user = verified;
    next();
  } catch (error) {
    return res.status(401).send({ error: "Invalid Token" });
  }
};

// Only lets through tokens issued for one of the given roles.
exports.requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).send({ error: "Forbidden" });
    }
    next();
  };
