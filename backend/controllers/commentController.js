import Comment from '../models/comment.js';
import Post from '../models/post.js';
import User from '../models/user.js';
import Log from '../models/log.js';

const getComments = async (req, res) => {
    
    const blogId = req.params.postId

    const data = await Comment.find({ blog: blogId })
    .populate("user", "name picture _id")
    .populate({
        path: "replyTo",
        populate: { path: "user", select: "name picture _id" }
    })
    .exec()

    res.send(data)
}

const addComment = async (req, res) => {
    try {
        const blogId = req.params.postId
        const userId = req.user._id
        const { comment, replyTo } = req.body
        console.log(req.body)

        const commentData = {
            blog: blogId,
            user: userId,
            comment: comment
        }

        if (replyTo) {
            commentData.replyTo = replyTo
        }

        const addedComment = await Comment.create(commentData)

        const addCommentToPost = await Post.findByIdAndUpdate(
            blogId,
            { $push: { comments: addedComment._id }, $inc: { commentsCount: 1 } },
            { new: true }
        )

        await User.findByIdAndUpdate(
            userId,
            { $inc: { 'stats.totalComments': 1 } }
        )

        await Log.create({
            user: userId,
            event: 'comment',
            metadata: { postId: blogId, blog: blogId, commentId: addedComment._id },
            timestamp: new Date()
        })

        const populatedComment = await Comment.findById(addedComment._id)
            .populate('user', 'name picture _id')
            .populate({
                path: 'replyTo',
                populate: { path: 'user', select: 'name picture _id' }
            })

        res.status(201).json(populatedComment)
    } catch (error) {
        console.error('addComment error', error)
        res.status(500).json({ success: false, message: 'Failed to add comment' })
    }
}

const updateComment = async (req, res) => {

    
}

const deleteComment = async (req, res) => {


}

export { getComments, addComment, updateComment, deleteComment };
