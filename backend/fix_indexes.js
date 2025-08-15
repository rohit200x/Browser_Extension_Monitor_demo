// backend/fix_indexes.js
require("dotenv").config();
const mongoose = require("mongoose");

async function main() {
  const uri =
    process.env.MONGODB_URI || "mongodb://localhost:27017/extension_monitor";
  console.log("Connecting to", uri);
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const db = mongoose.connection.db;
  const collName = process.env.EXT_COLLECTION_NAME || "extensions";

  try {
    const indexes = await db.collection(collName).indexes();
    console.log(
      "Existing indexes:",
      indexes.map((ix) => ({ name: ix.name, key: ix.key, unique: ix.unique }))
    );

    // If an existing index named 'extensionId_1' exists and is unique & not sparse,
    // drop it first to avoid duplicate-null errors.
    const hasExtIndex = indexes.find((ix) => ix.name === "extensionId_1");
    if (hasExtIndex) {
      console.log("Dropping existing index extensionId_1");
      await db.collection(collName).dropIndex("extensionId_1");
    } else {
      console.log(
        "No existing extensionId_1 index found, proceeding to create sparse unique index."
      );
    }

    // Create new sparse unique index on extensionId
    console.log("Creating sparse unique index on extensionId...");
    await db
      .collection(collName)
      .createIndex({ extensionId: 1 }, { unique: true, sparse: true });
    console.log("Created sparse unique index on extensionId.");

    // Verify
    const after = await db.collection(collName).indexes();
    console.log(
      "Indexes after change:",
      after.map((ix) => ({
        name: ix.name,
        key: ix.key,
        unique: ix.unique,
        sparse: ix.sparse,
      }))
    );

    console.log("Index fix completed.");
  } catch (err) {
    console.error(
      "Error fixing indexes:",
      err && err.message ? err.message : err
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
