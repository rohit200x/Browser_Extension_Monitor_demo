// backend/inspect_db.js
require("dotenv").config();
const mongoose = require("mongoose");

async function main() {
  const uri =
    process.env.MONGODB_URI ||
    "mongodb+srv://rohitshendurkar2017:rohitshendurkar2017@cluster0.7hd3etq.mongodb.net/";
  console.log("Connecting to", uri);
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const db = mongoose.connection.db;
  const names = await db.listCollections().toArray();
  console.log(
    "Collections:",
    names.map((n) => n.name)
  );

  const coll = db.collection("extensions");
  const total = await coll.countDocuments();
  console.log("extensions collection count =", total);

  console.log("\nTop 50 docs (fetchedAt desc):");
  const docs = await coll.find({}).sort({ fetchedAt: -1 }).limit(50).toArray();
  docs.forEach((d, i) => {
    console.log(
      `${i + 1}. _id=${d._id} extId=${d.extId} browser=${d.browser} name=${
        d.name
      } fetchedAt=${d.fetchedAt} risk=${d.riskScore}`
    );
  });

  const distinctExtId = await coll.distinct("extId");
  console.log("\ndistinct extId count =", distinctExtId.length);

  const byBrowser = await coll
    .aggregate([{ $group: { _id: "$browser", count: { $sum: 1 } } }])
    .toArray();
  console.log("\nBy browser:", byBrowser);

  await mongoose.disconnect();
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
