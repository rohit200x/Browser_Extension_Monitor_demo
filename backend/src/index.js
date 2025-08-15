require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const bodyParser = require("body-parser");
const connectDB = require("./config/db");
const extensionRoutes = require("./routes/extensions");
const clientRoutes = require("./routes/clients");
const debugRoutes = require("./routes/debug"); // debug route
const scheduler = require("./cron/scheduler");

const app = express();
const PORT = process.env.PORT || 4000;

// connect DB
connectDB();

app.use(cors());
app.use(morgan("dev"));
app.use(bodyParser.json());

// routes
app.use("/api/extensions", extensionRoutes);
app.use("/api/clients", clientRoutes);

// debug route (local dev only) - shows up to 1000 docs
app.use("/api/debug", debugRoutes);

app.get("/", (req, res) =>
  res.json({ ok: true, msg: "Extension monitor backend" })
);

// start scheduler (will run once immediately and then per CRON)
scheduler.start();

app.listen(PORT, () =>
  console.log(`Server listening on http://localhost:${PORT}`)
);
