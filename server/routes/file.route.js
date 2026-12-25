const express = require("express");
const { openFile } = require("../config/fileStore");

const router = express.Router();

// Public: only profile photos are stored here. Private files (lab reports)
// will get their own authenticated route.
router.get("/:id", async (req, res, next) => {
  try {
    const file = await openFile(req.params.id);
    if (!file) return res.status(404).send({ error: "File not found" });
    res.set({
      "Content-Type": file.contentType,
      "Content-Length": String(file.length),
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    });
    file.stream.on("error", next).pipe(res);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
