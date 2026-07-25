import Log from '../models/log.js';
import Post from '../models/post.js';
import Comment from '../models/comment.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const startOfUtcDay = (date) =>
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));

const endOfUtcDay = (date) =>
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));

const parseDateBoundary = (value, boundary = 'start') => {
    if (!value) return null;

    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnlyMatch) {
        const [, year, month, day] = dateOnlyMatch;
        return boundary === 'end'
            ? new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999))
            : new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 0, 0, 0, 0));
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return boundary === 'end' ? endOfUtcDay(parsed) : startOfUtcDay(parsed);
};

const resolveRange = (period, startValue, endValue) => {
    if (startValue && endValue) {
        const start = parseDateBoundary(startValue, 'start');
        const end = parseDateBoundary(endValue, 'end');
        return { start, end };
    }

    const now = new Date();
    const currentDay = startOfUtcDay(now);

    if (period === 'month') {
        return {
            start: new Date(Date.UTC(currentDay.getUTCFullYear(), currentDay.getUTCMonth(), 1, 0, 0, 0, 0)),
            end: new Date(Date.UTC(currentDay.getUTCFullYear(), currentDay.getUTCMonth() + 1, 0, 23, 59, 59, 999)),
        };
    }

    if (period === 'year') {
        return {
            start: new Date(Date.UTC(currentDay.getUTCFullYear(), 0, 1, 0, 0, 0, 0)),
            end: new Date(Date.UTC(currentDay.getUTCFullYear(), 11, 31, 23, 59, 59, 999)),
        };
    }

    const dayOfWeek = currentDay.getUTCDay();
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const start = new Date(currentDay);
    start.setUTCDate(currentDay.getUTCDate() - mondayOffset);

    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);
    end.setUTCHours(23, 59, 59, 999);

    return { start, end };
};

const getBucketExpression = (fieldName, period) => ({
    $dateToString: {
        format: period === 'year' ? '%Y-%m' : '%Y-%m-%d',
        date: `$${fieldName}`,
    },
});

const formatUtcDateKey = (date) => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const createEmptyBucket = (key, label) => ({
    key,
    label,
    views: 0,
    likes: 0,
    comments: 0,
    posts: 0,
    commentsMade: 0,
    commentsReceived: 0,
    total: 0,
});

const buildSeries = (period, startOfRange, endOfRange) => {
    if (period === 'year') {
        const year = startOfRange.getUTCFullYear();

        return MONTH_LABELS.map((label, index) =>
            createEmptyBucket(`${year}-${String(index + 1).padStart(2, '0')}`, label)
        );
    }

    const series = [];
    const cursor = new Date(startOfRange);

    while (cursor <= endOfRange) {
        const key = formatUtcDateKey(cursor);
        const label = period === 'week'
            ? WEEKDAY_LABELS[(cursor.getUTCDay() + 6) % 7]
            : String(cursor.getUTCDate());

        series.push(createEmptyBucket(key, label));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return series;
};

const applyCountsToSeries = (seriesMap, rows, metric) => {
    rows.forEach((row) => {
        const bucket = seriesMap.get(row._id);
        if (bucket) {
            bucket[metric] = row.count;
        }
    });
};

const ensureAuthorizedUser = (req, res) => {
    const requestedUserId = req.params.userId || req.user._id;

    if (requestedUserId.toString() !== req.user._id.toString()) {
        res.status(403).json({ success: false, message: 'Forbidden: user mismatch' });
        return null;
    }

    return req.user._id;
};

const parseLimit = (value, fallback = 30, max = 100) => {
    const parsed = Number.parseInt(value, 10);

    if (Number.isNaN(parsed) || parsed <= 0) {
        return fallback;
    }

    return Math.min(parsed, max);
};

const normalizePostPreview = (post) => {
    if (!post) return null;

    return {
        _id: post._id,
        title: post.title,
        summary: post.summary || '',
        coverImage: post.coverImage,
        releaseDate: post.releaseDate,
        categories: post.categories || [],
        user: post.user
            ? {
                _id: post.user._id,
                name: post.user.name,
                picture: post.user.picture,
            }
            : null,
    };
};

const logUserAction = async ( req, res ) => {
    
    try {

        const userId = req.user._id
        const { event, metadata } = req.body

        await Log.create({
            user: userId,
            event: event,
            metadata: metadata,
            timestamp: new Date()
        })

        res.status(200).json({success: true})

    } catch (error) {
        res.status(500).json({success: false, message: "Server Error"})
    }
}

const getActivityHistory = async ( req, res ) => {
    
    try {
        const userId = ensureAuthorizedUser(req, res);
        if (!userId) return;

        const period = ['week', 'month', 'year'].includes((req.query.period || '').toLowerCase())
            ? req.query.period.toLowerCase()
            : 'week';
        const { start: startOfRange, end: endOfRange } = resolveRange(period, req.query.start, req.query.end);

        if (!startOfRange || !endOfRange || Number.isNaN(startOfRange.getTime()) || Number.isNaN(endOfRange.getTime())) {
            return res.status(400).json({ success: false, message: 'Invalid start/end date' });
        }

        const limit = parseLimit(req.query.limit, 40, 120);
        const activityLogLimit = Math.max(limit, 60);
        const commentDateBucket = getBucketExpression('createdAt', period);
        const postDateBucket = getBucketExpression('releaseDate', period);

        const [viewLogs, rawLikeLogs, replies, posts, replyCounts, postCounts, totalViewCount, totalLikeEventCount, totalLikeCount] = await Promise.all([
            Log.find({
                user: userId,
                event: 'view_blog',
                timestamp: { $gte: startOfRange, $lte: endOfRange },
            })
                .sort({ timestamp: -1 })
                .limit(activityLogLimit)
                .select('event metadata timestamp')
                .lean(),
            Log.find({
                user: userId,
                event: 'like_blog',
                timestamp: { $gte: startOfRange, $lte: endOfRange },
            })
                .sort({ timestamp: -1 })
                .limit(activityLogLimit)
                .select('event metadata timestamp')
                .lean(),
            Comment.find({
                user: userId,
                createdAt: { $gte: startOfRange, $lte: endOfRange },
            })
                .sort({ createdAt: -1 })
                .limit(activityLogLimit)
                .select('blog comment replyTo createdAt')
                .lean(),
            Post.find({
                user: userId,
                releaseDate: { $gte: startOfRange, $lte: endOfRange },
            })
                .sort({ releaseDate: -1 })
                .limit(activityLogLimit)
                .select('title summary coverImage releaseDate categories user')
                .populate('user', 'name picture')
                .lean(),
            Comment.aggregate([
                {
                    $match: {
                        user: userId,
                        createdAt: { $gte: startOfRange, $lte: endOfRange },
                    },
                },
                {
                    $group: {
                        _id: commentDateBucket,
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
            Post.aggregate([
                {
                    $match: {
                        user: userId,
                        releaseDate: { $gte: startOfRange, $lte: endOfRange },
                    },
                },
                {
                    $group: {
                        _id: postDateBucket,
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
            Log.countDocuments({
                user: userId,
                event: 'view_blog',
                timestamp: { $gte: startOfRange, $lte: endOfRange },
            }),
            Log.countDocuments({
                user: userId,
                event: 'like_blog',
                timestamp: { $gte: startOfRange, $lte: endOfRange },
            }),
            Log.countDocuments({
                user: userId,
                event: 'like_blog',
                timestamp: { $gte: startOfRange, $lte: endOfRange },
                'metadata.action': { $ne: 'unlike' },
            }),
        ]);

        const likeLogs = rawLikeLogs.filter((log) => log.metadata?.action !== 'unlike');
        const unlikeLogs = rawLikeLogs.filter((log) => log.metadata?.action === 'unlike');

        const postIdsToLoad = new Set();
        viewLogs.forEach((log) => {
            const postId = log.metadata?.postId || log.metadata?.blog;
            if (postId) postIdsToLoad.add(postId.toString());
        });
        likeLogs.forEach((log) => {
            const postId = log.metadata?.postId || log.metadata?.blog;
            if (postId) postIdsToLoad.add(postId.toString());
        });
        unlikeLogs.forEach((log) => {
            const postId = log.metadata?.postId || log.metadata?.blog;
            if (postId) postIdsToLoad.add(postId.toString());
        });
        replies.forEach((reply) => {
            if (reply.blog) postIdsToLoad.add(reply.blog.toString());
        });

        const relatedPosts = await Post.find({ _id: { $in: Array.from(postIdsToLoad) } })
            .select('title summary coverImage releaseDate categories user')
            .populate('user', 'name picture')
            .lean();
        const postsById = relatedPosts.reduce((acc, post) => {
            acc[post._id.toString()] = normalizePostPreview(post);
            return acc;
        }, {});

        const activity = [
            ...posts.map((post) => ({
                id: `post-${post._id.toString()}`,
                type: 'post',
                timestamp: post.releaseDate,
                title: 'Published a post',
                detail: post.title,
                excerpt: post.summary || '',
                post: normalizePostPreview(post),
            })),
            ...replies.map((reply) => {
                const postId = reply.blog?.toString();
                const relatedPost = postId ? postsById[postId] : null;

                return {
                    id: `reply-${reply._id.toString()}`,
                    type: 'reply',
                    timestamp: reply.createdAt,
                    title: reply.replyTo ? 'Replied to a discussion' : 'Commented on a post',
                    detail: relatedPost?.title || 'Post unavailable',
                    excerpt: reply.comment,
                    post: relatedPost,
                };
            }),
            ...viewLogs.map((log) => {
                const postId = log.metadata?.postId || log.metadata?.blog;
                const relatedPost = postId ? postsById[postId.toString()] : null;

                return {
                    id: `view-${log._id.toString()}`,
                    type: 'view',
                    timestamp: log.timestamp,
                    title: 'Read a post',
                    detail: relatedPost?.title || 'Post unavailable',
                    excerpt: relatedPost?.summary || '',
                    post: relatedPost,
                };
            }),
            ...likeLogs.map((log) => {
                const postId = log.metadata?.postId || log.metadata?.blog;
                const relatedPost = postId ? postsById[postId.toString()] : null;

                return {
                    id: `like-${log._id.toString()}`,
                    type: 'like',
                    timestamp: log.timestamp,
                    title: 'Liked a post',
                    detail: relatedPost?.title || 'Post unavailable',
                    excerpt: relatedPost?.summary || '',
                    post: relatedPost,
                };
            }),
            ...unlikeLogs.map((log) => {
                const postId = log.metadata?.postId || log.metadata?.blog;
                const relatedPost = postId ? postsById[postId.toString()] : null;

                return {
                    id: `unlike-${log._id.toString()}`,
                    type: 'unlike',
                    timestamp: log.timestamp,
                    title: 'Removed a like',
                    detail: relatedPost?.title || 'Post unavailable',
                    excerpt: relatedPost?.summary || '',
                    post: relatedPost,
                };
            }),
        ]
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, limit)
            .map((entry) => ({
                ...entry,
                timestamp: new Date(entry.timestamp).toISOString(),
            }));

        const series = buildSeries(period, startOfRange, endOfRange).map((bucket) => ({
            key: bucket.key,
            label: bucket.label,
            posts: 0,
            replies: 0,
            contributions: 0,
        }));
        const seriesMap = new Map(series.map((bucket) => [bucket.key, bucket]));
        applyCountsToSeries(seriesMap, replyCounts, 'replies');
        applyCountsToSeries(seriesMap, postCounts, 'posts');

        series.forEach((bucket) => {
            bucket.contributions = bucket.posts + bucket.replies;
        });

        const replyTotal = replyCounts.reduce((sum, row) => sum + row.count, 0);
        const postTotal = postCounts.reduce((sum, row) => sum + row.count, 0);

        res.status(200).json({
            success: true,
            period,
            range: {
                start: startOfRange.toISOString(),
                end: endOfRange.toISOString(),
            },
            summary: {
                totalActivity: totalViewCount + totalLikeEventCount + replyTotal + postTotal,
                contributions: replyTotal + postTotal,
                replies: replyTotal,
                posts: postTotal,
                views: totalViewCount,
                likes: totalLikeCount,
            },
            series,
            activity,
        });

    } catch (error) {
        res.status(500).json({success: false, message: "Server Error"})
    }
}

const getUserReadingHistory = async ( req, res ) => {
    
    try {
        const userId = ensureAuthorizedUser(req, res);
        if (!userId) return;

        const period = ['week', 'month', 'year'].includes((req.query.period || '').toLowerCase())
            ? req.query.period.toLowerCase()
            : 'week';
        const { start: startOfRange, end: endOfRange } = resolveRange(period, req.query.start, req.query.end);

        if (!startOfRange || !endOfRange || Number.isNaN(startOfRange.getTime()) || Number.isNaN(endOfRange.getTime())) {
            return res.status(400).json({ success: false, message: 'Invalid start/end date' });
        }

        const limit = parseLimit(req.query.limit, 24, 80);

        const groupedHistory = await Log.aggregate([
            {
                $match: {
                    user: userId,
                    event: 'view_blog',
                    timestamp: { $gte: startOfRange, $lte: endOfRange },
                },
            },
            {
                $addFields: {
                    analyticsPostId: { $ifNull: ['$metadata.postId', '$metadata.blog'] },
                },
            },
            {
                $match: {
                    analyticsPostId: { $ne: null },
                },
            },
            {
                $group: {
                    _id: '$analyticsPostId',
                    views: { $sum: 1 },
                    firstViewedAt: { $min: '$timestamp' },
                    lastViewedAt: { $max: '$timestamp' },
                },
            },
            { $sort: { lastViewedAt: -1 } },
        ]);

        const historyRows = groupedHistory.slice(0, limit);
        const postIds = historyRows.map((row) => row._id);

        const posts = await Post.find({ _id: { $in: postIds } })
            .select('title summary coverImage releaseDate categories user views likesCount commentsCount')
            .populate('user', 'name picture')
            .lean();
        const postsById = posts.reduce((acc, post) => {
            acc[post._id.toString()] = post;
            return acc;
        }, {});

        const history = historyRows
            .map((row) => {
                const post = postsById[row._id.toString()];
                if (!post) return null;

                return {
                    postId: row._id,
                    views: row.views,
                    firstViewedAt: row.firstViewedAt.toISOString(),
                    lastViewedAt: row.lastViewedAt.toISOString(),
                    post: {
                        ...normalizePostPreview(post),
                        views: post.views || 0,
                        likesCount: post.likesCount || 0,
                        commentsCount: post.commentsCount || 0,
                    },
                };
            })
            .filter(Boolean);

        res.status(200).json({
            success: true,
            period,
            range: {
                start: startOfRange.toISOString(),
                end: endOfRange.toISOString(),
            },
            summary: {
                totalReads: groupedHistory.reduce((sum, row) => sum + row.views, 0),
                uniquePosts: groupedHistory.length,
            },
            history,
        });

    } catch (error) {
        res.status(500).json({success: false, message: "Server Error"})
    }
}

const getBlogStats = async ( req, res ) => {
    
    try {

        const activity = await Log.find({event: "view_blog"}).sort({timestamp: -1}).limit(50)

        res.status(200).json(activity)

    } catch (error) {
        res.status(500).json({success: false, message: "Server Error"})
    }
}

const getPeriodStats = async (req, res) => {
    try {
        const userId = ensureAuthorizedUser(req, res);
        if (!userId) return;

        const period = ['week', 'month', 'year'].includes((req.query.period || '').toLowerCase())
            ? req.query.period.toLowerCase()
            : 'week';

        const { start: startOfRange, end: endOfRange } = resolveRange(period, req.query.start, req.query.end);

        if (!startOfRange || !endOfRange || Number.isNaN(startOfRange.getTime()) || Number.isNaN(endOfRange.getTime())) {
            return res.status(400).json({ success: false, message: 'Invalid start/end date' });
        }

        const requestedPostId = req.query.postId?.toString();

        const userPosts = await Post.find({ user: userId }).select('_id').lean();
        let scopedPostIds = userPosts.map((post) => post._id);

        if (requestedPostId) {
            const ownsRequestedPost = scopedPostIds.some((postId) => postId.toString() === requestedPostId);

            if (!ownsRequestedPost) {
                return res.status(403).json({ success: false, message: 'You can only view stats for your own posts' });
            }

            scopedPostIds = scopedPostIds.filter((postId) => postId.toString() === requestedPostId);
        }

        const series = buildSeries(period, startOfRange, endOfRange);
        const seriesMap = new Map(series.map((bucket) => [bucket.key, bucket]));

        const emptyResult = Promise.resolve([]);
        const logDateBucket = getBucketExpression('timestamp', period);
        const commentDateBucket = getBucketExpression('createdAt', period);
        const postDateBucket = getBucketExpression('releaseDate', period);

        const [viewsReceived, likesReceived, commentsMade, commentsReceived, postsPublished] = await Promise.all([
            scopedPostIds.length > 0
                ? Log.aggregate([
                    {
                        $match: {
                            event: 'view_blog',
                            timestamp: { $gte: startOfRange, $lte: endOfRange },
                        },
                    },
                    {
                        $addFields: {
                            analyticsPostId: { $ifNull: ['$metadata.postId', '$metadata.blog'] },
                        },
                    },
                    {
                        $match: {
                            analyticsPostId: { $in: scopedPostIds },
                        },
                    },
                    {
                        $group: {
                            _id: logDateBucket,
                            count: { $sum: 1 },
                        },
                    },
                    { $sort: { _id: 1 } },
                ])
                : emptyResult,
            scopedPostIds.length > 0
                ? Log.aggregate([
                    {
                        $match: {
                            event: 'like_blog',
                            timestamp: { $gte: startOfRange, $lte: endOfRange },
                            'metadata.action': { $ne: 'unlike' },
                        },
                    },
                    {
                        $addFields: {
                            analyticsPostId: { $ifNull: ['$metadata.postId', '$metadata.blog'] },
                        },
                    },
                    {
                        $match: {
                            analyticsPostId: { $in: scopedPostIds },
                        },
                    },
                    {
                        $group: {
                            _id: logDateBucket,
                            count: { $sum: 1 },
                        },
                    },
                    { $sort: { _id: 1 } },
                ])
                : emptyResult,
            Comment.aggregate([
                {
                    $match: {
                        user: userId,
                        createdAt: { $gte: startOfRange, $lte: endOfRange },
                    },
                },
                {
                    $group: {
                        _id: commentDateBucket,
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
            scopedPostIds.length > 0
                ? Comment.aggregate([
                    {
                        $match: {
                            blog: { $in: scopedPostIds },
                            user: { $ne: userId },
                            createdAt: { $gte: startOfRange, $lte: endOfRange },
                        },
                    },
                    {
                        $group: {
                            _id: commentDateBucket,
                            count: { $sum: 1 },
                        },
                    },
                    { $sort: { _id: 1 } },
                ])
                : emptyResult,
            Post.aggregate([
                {
                    $match: {
                        user: userId,
                        releaseDate: { $gte: startOfRange, $lte: endOfRange },
                    },
                },
                {
                    $group: {
                        _id: postDateBucket,
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
        ]);

        applyCountsToSeries(seriesMap, viewsReceived, 'views');
        applyCountsToSeries(seriesMap, likesReceived, 'likes');
        applyCountsToSeries(seriesMap, commentsMade, 'commentsMade');
        applyCountsToSeries(seriesMap, commentsReceived, 'commentsReceived');
        applyCountsToSeries(seriesMap, postsPublished, 'posts');

        series.forEach((bucket) => {
            bucket.comments = bucket.commentsMade + bucket.commentsReceived;
            bucket.total = bucket.views + bucket.likes + bucket.comments + bucket.posts;
        });

        const summary = series.reduce(
            (acc, bucket) => {
                acc.views += bucket.views;
                acc.likes += bucket.likes;
                acc.comments += bucket.comments;
                acc.posts += bucket.posts;
                acc.commentsMade += bucket.commentsMade;
                acc.commentsReceived += bucket.commentsReceived;
                return acc;
            },
            {
                views: 0,
                likes: 0,
                comments: 0,
                posts: 0,
                commentsMade: 0,
                commentsReceived: 0,
            }
        );

        res.status(200).json({
            success: true,
            period,
            range: {
                start: startOfRange.toISOString(),
                end: endOfRange.toISOString(),
            },
            summary,
            series,
        });
    } catch (error) {
        console.error('[getPeriodStats] error:', error);
        res.status(500).json({success: false, message: "Server Error"});
    }
}

export { logUserAction, getActivityHistory, getUserReadingHistory, getBlogStats, getPeriodStats };
