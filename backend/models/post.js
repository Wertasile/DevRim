import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const postSchema = new Schema({
    title: {type: String, required: true},
    summary: {type: String, maxLength: 250, default: undefined}, // Optional, max 250 chars
    content: {type: Object, required: true},
    releaseDate : {type: Date}, // we use form with type: date-time local
    user: {type: Schema.Types.ObjectId, ref: "user"},
    comments: [{type: Schema.Types.ObjectId, ref:"comment"}],
    likes: [{type: Schema.Types.ObjectId, ref:"user"}],
    categories: [{type: String}],
    coverImage: {type: String, default: undefined}, // Optional cover image URL

  // Aggregated stats
  views: {type: Number, default : 0},
  likesCount: {type: Number, default : 0},
  commentsCount: {type: Number, default : 0}
})

export default mongoose.model("post", postSchema);