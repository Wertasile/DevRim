import dotenv from "dotenv";
import mongoose from "mongoose";
import aggregateStats from "./jobs/aggregateStats.js";
import aggregateCommunityStats from "./jobs/aggregateCommunityStats.js";

dotenv.config();

mongoose.connect(process.env.MONGO_DB)
  .then(() => {
    console.log("Connected to MongoDB ✅");
    aggregateStats();
    aggregateCommunityStats();
  })
  .catch((err) => {
    console.error("Mongo connection error:", err);
    process.exit(1);
  });
