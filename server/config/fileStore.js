const { Readable } = require("stream");
const mongoose = require("mongoose");

// Uploaded files live in MongoDB (GridFS), so they survive redeploys on
// hosts whose disk is wiped. Bucket "files": collections files.files and
// files.chunks.
const bucket = () =>
  new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "files" });

const toObjectId = (id) =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id)
    ? new mongoose.Types.ObjectId(id)
    : null;

// Stores `buffer` and returns the new file's id as a hex string.
const saveFile = (buffer, { filename, contentType, ownerId }) =>
  new Promise((resolve, reject) => {
    const upload = bucket().openUploadStream(filename, {
      metadata: { contentType, ownerId: String(ownerId) },
    });
    Readable.from([buffer])
      .pipe(upload)
      .on("error", reject)
      .on("finish", () => resolve(String(upload.id)));
  });

// Returns a stream of the file, or null for an invalid or unknown id.
const openFile = async (id) => {
  const _id = toObjectId(id);
  if (!_id) return null;
  const [file] = await bucket().find({ _id }).limit(1).toArray();
  if (!file) return null;
  return {
    stream: bucket().openDownloadStream(_id),
    contentType: (file.metadata && file.metadata.contentType) || "application/octet-stream",
    length: file.length,
  };
};

// Reads a whole file into memory; null for an invalid or unknown id.
const readFileBuffer = async (id) => {
  const file = await openFile(id);
  if (!file) return null;
  const chunks = [];
  for await (const chunk of file.stream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const deleteFile = async (id) => {
  const _id = toObjectId(id);
  if (!_id) return;
  try {
    await bucket().delete(_id);
  } catch (error) {
    if (!/FileNotFound|File not found/i.test(error.message)) throw error;
  }
};

// Deletes every file owned by one of `ownerIds`; returns how many.
const deleteFilesByOwner = async (ownerIds) => {
  if (!ownerIds.length) return 0;
  const files = await bucket()
    .find({ "metadata.ownerId": { $in: ownerIds.map(String) } }, { projection: { _id: 1 } })
    .toArray();
  for (const file of files) await deleteFile(String(file._id));
  return files.length;
};

module.exports = { saveFile, openFile, readFileBuffer, deleteFile, deleteFilesByOwner };
