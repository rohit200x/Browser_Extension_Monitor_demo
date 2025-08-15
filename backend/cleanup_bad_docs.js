// backend/cleanup_bad_docs.js
require("dotenv").config();
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

async function main() {
  const uri =
    process.env.MONGODB_URI || "mongodb://localhost:27017/extension_monitor";
  console.log("Connecting to", uri);
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const db = mongoose.connection.db;
  const coll = db.collection("extensions");

  // Find potentially-bad docs: missing extId OR missing browser
  const query = {
    $or: [
      { extId: { $exists: false } },
      { extId: null },
      { extId: "" },
      { browser: { $exists: false } },
      { browser: null },
    ],
  };

  const badDocs = await coll.find(query).toArray();
  console.log("Found bad docs count =", badDocs.length);

  if (badDocs.length) {
    const backupFile = path.resolve(
      process.cwd(),
      `bad_extensions_backup_${Date.now()}.json`
    );
    fs.writeFileSync(backupFile, JSON.stringify(badDocs, null, 2), "utf8");
    console.log("Backed up bad docs to", backupFile);

    const deleteResult = await coll.deleteMany(query);
    console.log("Deleted docs count =", deleteResult.deletedCount);
  } else {
    console.log("No bad docs to clean.");
  }

  // Show remaining total
  const remaining = await coll.countDocuments();
  console.log("Remaining extensions count =", remaining);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
