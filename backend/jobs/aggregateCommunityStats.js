// cron job for aggregating popular communities
import cron from "node-cron";
import Community from "../models/community.js";
import Log from "../models/log.js";
import Trending from "../models/trending.js";

function aggregateCommunityStats() {
    cron.schedule("0 * * * *", async () => {
        try {
            const ONE_WEEK_AGO = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

            const popularCommunities = await Log.aggregate([
                {
                    $match: { event: { $in: ["view_community", "join_community"] }, timestamp: { $gte: ONE_WEEK_AGO }}
                },
                {
                    $group: { _id: "$metadata.community", score: { $sum: 1 } }
                },
                {
                    $sort: { score: -1 }
                },
                {
                    $limit: 50
                }
            ]);

            // Save to Trending Collection
            if (popularCommunities && popularCommunities.length) {
                await Trending.replaceOne(
                    { type: "communities" },
                    {
                        type: "communities",
                        communities: popularCommunities.map(c => ({ community: c._id, score: c.score })),
                        updatedAt: new Date()
                    },
                    { upsert: true }
                );

                // Populate the document
                const populatedTrending = await Trending.findOne({ type: "communities" })
                    .populate({
                        path: "communities.community",
                        select: "name description members creator",
                        populate: {
                            path: "creator",
                            select: "name picture"
                        }
                    })
                    .exec();

                console.log("aggregateCommunityStats: popular communities updated", populatedTrending.communities.slice(0, 5));
            }
        } catch (error) {
            console.error("aggregateCommunityStats error:", error);
        }
    });
    console.log("Community aggregation cron job runs hourly and is scheduled");
}

setInterval(() => {
    console.log("⏱️ Community aggregation worker alive at", new Date().toISOString());
}, 60 * 1000);

export default aggregateCommunityStats;