import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const LogSchema = new Schema({

    user: { type: Schema.Types.ObjectId, ref: "user", required: true },
    event: {
        type: String,
        enum: ["comment", "share", "follow", "view_community", "view_blog", "like_blog", "bookmark_blog"],
        required: true
    },
    metadata: {
        postId  : { type: Schema.Types.ObjectId, ref: "post" },
        commentId: { type: Schema.Types.ObjectId, ref: "comment" },
        blog: { type: Schema.Types.ObjectId, ref: "post" },  // Allow blog field for view_blog events
        action: { type: String }
    },
    timestamp: { type: Date, default: Date.now }
    
})


// useful indexes
LogSchema.index({ user: 1, timestamp: -1 });                          // to find a user's recent activity
LogSchema.index({ "metadata.postId": 1, event: 1, timestamp: -1 });     // to find all view events for a particular post
LogSchema.index({ event: 1, timestamp: -1 });                           // based on event, and based on recency, it is categorised

export default mongoose.model("log", LogSchema)



