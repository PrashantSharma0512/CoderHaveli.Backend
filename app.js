require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");

const mongoConnect = require("./connection");

const app = express();

/* ==========================================================
    CORS
========================================================== */

const allowedOrigin = [
  "https://coderhaveli.vercel.app",
  "http://localhost:5173",
  "http://localhost:3001",
  "https://coderhaveli.foodyninja.in"
];

app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  })
);

app.options(
  "*",
  cors({
    origin: allowedOrigin,
    credentials: true
  })
);

/* ==========================================================
    Body Parser
========================================================== */

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

/* ==========================================================
    MongoDB
========================================================== */

mongoConnect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ MongoDB Connected");
    try {
      const contestScheduler = require("./services/contestScheduler.service");
      await contestScheduler.init();
    } catch (schedErr) {
      console.error("Contest scheduler init error:", schedErr.message);
    }
  })
  .catch((err) => console.error("❌ MongoDB Connection Error:", err));

require("./models")(mongoose);

/* ==========================================================
    Morgan
========================================================== */

morgan.token("coloredstatus", function (req, res) {

  const status = res.statusCode;

  let color = "\x1b[0m";

  if (status >= 500) color = "\x1b[31m";
  else if (status >= 400) color = "\x1b[33m";
  else if (status >= 300) color = "\x1b[36m";
  else if (status >= 200) color = "\x1b[32m";

  return `${color}${status}\x1b[0m`;

});

morgan.token("datetime", function () {

  return new Date().toLocaleString();

});

app.use(
  morgan(":datetime :url :response-time ms :coloredstatus")
);

/* ==========================================================
    Health Check
========================================================== */

app.get("/", (req, res) => {

  res.json({
    success: true,
    message: "CoderHaveli Backend Running 🚀"
  });

});

/* ==========================================================
    Routes
========================================================== */

app.use("/api/auth", require("./routes/auth"));

app.use("/api", require("./routes/index"));

app.use("/api", require("./routes/problem"));

app.use("/api/cart", require("./routes/cart"));

app.use("/api/payment", require("./routes/payment"));

app.use("/admin", require("./routes/admin"));
app.use("/api/admin", require("./routes/admin"));

app.use("/analytics", require("./routes/analytics"));
app.use("/api/analytics", require("./routes/analytics"));

app.use("/api/newsletter", require("./routes/newsletter"));

app.use("/api/contests", require("./routes/contest"));

app.use("/api/admin/contests", require("./routes/adminContest"));

app.use("/api/college-admin", require("./routes/collegeAdmin"));

app.use("/api/daily", require("./routes/daily"));

/* ==========================================================
    Analytics
========================================================== */

const flushAnalytics = require("./utils/analyticsFlusher");

const FLUSH_INTERVAL = 6000;

setInterval(async () => {

  try {

    await flushAnalytics();

  } catch (error) {

    console.error(error);

  }

}, FLUSH_INTERVAL);

/* ==========================================================
    News Pipeline Workers (On-Demand)
========================================================== */

// Workers are spawned on-demand by scheduler/news.cron.js or manual triggers
// to allow Layerbase/Upstash Redis to enter sleep mode when idle.
console.log("✅ News pipeline configured (On-Demand BullMQ Workers)");

/* =========================================================
    News Cron Jobs
========================================================= */

require("./scheduler/news.cron");


/* ==========================================================
    Server
========================================================== */

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
}

module.exports = app;
