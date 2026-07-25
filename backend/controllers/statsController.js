import Log from '../models/log.js';
import Post from '../models/post.js';
import Comment from '../models/comment.js';

// Helper: get the precise week/month bounds for a reference date
const getPeriodBounds = (period, referenceDate = new Date()) => {
  const ref = new Date(referenceDate);

  if (period === 'weekly') {
    // ISO week: Monday through Sunday
    const day = ref.getDay();
    const diffToMonday = (day + 6) % 7; // Monday=0
    const start = new Date(ref);
    start.setDate(ref.getDate() - diffToMonday);
    start.setHours(0, 0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  if (period === 'monthly') {
    const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  // Daily fallback uses the last 30 days from (and including) today
  const end = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 23, 59, 59, 999);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  start.setHours(0, 0, 0, 0, 0);
  return { start, end };
};

// Helper: get computed date range from query options
const getDateRange = (period = 'daily', rangeStart, rangeEnd, referenceDate) => {
  if (rangeStart && rangeEnd) {
    const start = new Date(rangeStart);
    const end = new Date(rangeEnd);
    if (!isNaN(start) && !isNaN(end)) {
      return { start, end };
    }
  }

  if (referenceDate) {
    return getPeriodBounds(period, referenceDate);
  }

  return getPeriodBounds(period);
};

// Format date for grouping
const getDateBucketKey = (date, period) => {
  if (period === 'daily') {
    return date.toISOString().split('T')[0]; // YYYY-MM-DD
  } else if (period === 'weekly') {
    const d = new Date(date);
    const week = Math.floor((d.getDate() - d.getDay() + 6) / 7);
    return `${d.getFullYear()}-W${String(week + 1).padStart(2, '0')}`;
  } else if (period === 'monthly') {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }
};

// GET /stats/user-overview - Overview stats for user
const getUserOverview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = 'daily', rangeStart, rangeEnd, referenceDate } = req.query;
    const { start, end } = getDateRange(period, rangeStart, rangeEnd, referenceDate);

    // Get all user posts
    const posts = await Post.find({ user: userId }).select('_id');
    const postIds = posts.map(p => p._id);

    const totalPosts = posts.length;

    // Likes on user posts in range
    const totalLikes = await Log.countDocuments({
      event: 'like_blog',
      'metadata.blog': { $in: postIds },
      timestamp: { $gte: start, $lte: end }
    });

    // Views on user posts in range
    const totalViews = await Log.countDocuments({
      event: 'view_blog',
      'metadata.blog': { $in: postIds },
      timestamp: { $gte: start, $lte: end }
    });

    // Comments on user posts, plus comments contributed by user, in range
    const commentsOnPosts = postIds.length
      ? await Comment.countDocuments({
          blog: { $in: postIds },
          createdAt: { $gte: start, $lte: end }
        })
      : 0;

    const commentsContributed = await Comment.countDocuments({
      user: userId,
      createdAt: { $gte: start, $lte: end }
    });

    const totalComments = commentsOnPosts + commentsContributed;

    res.json({
      period,
      totalPosts,
      totalViews,
      totalLikes,
      totalComments,
      commentsOnPosts,
      commentsContributed,
      dateRange: { start, end }
    });
  } catch (error) {
    console.error('getUserOverview error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /stats/views-breakdown - Breakdown of views over time
const getViewsBreakdown = async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = 'daily', rangeStart, rangeEnd, referenceDate } = req.query;
    const { start, end } = getDateRange(period, rangeStart, rangeEnd, referenceDate);

    // Get user's posts
    const posts = await Post.find({ user: userId }).select('_id title');
    const postIds = posts.map(p => p._id);

    if (postIds.length === 0) {
      return res.json({ period, data: [] });
    }

    // Aggregate views by date/week/month
    const viewsAgg = await Log.aggregate([
      {
        $match: {
          event: 'view_blog',
          'metadata.blog': { $in: postIds },
          timestamp: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: period === 'daily' ? '%Y-%m-%d' : period === 'weekly' ? '%Y-W%V' : '%Y-%m',
              date: '$timestamp'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      period,
      data: viewsAgg.map(d => ({
        date: d._id,
        views: d.count
      })),
      dateRange: { start, end }
    });
  } catch (error) {
    console.error('getViewsBreakdown error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /stats/engagement-breakdown - Breakdown of likes/bookmarks over time
const getEngagementBreakdown = async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = 'daily', rangeStart, rangeEnd, referenceDate } = req.query;
    const { start, end } = getDateRange(period, rangeStart, rangeEnd, referenceDate);

    // Get user's posts
    const posts = await Post.find({ user: userId }).select('_id');
    const postIds = posts.map(p => p._id);

    if (postIds.length === 0) {
      return res.json({ period, data: [] });
    }

    // Aggregate engagement by event type and date
    const engagementAgg = await Log.aggregate([
      {
        $match: {
          event: { $in: ['like_blog', 'bookmark_blog'] },
          'metadata.blog': { $in: postIds },
          timestamp: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: {
            date: {
              $dateToString: {
                format: period === 'daily' ? '%Y-%m-%d' : period === 'weekly' ? '%Y-W%V' : '%Y-%m',
                date: '$timestamp'
              }
            },
            event: '$event'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1, '_id.event': 1 } }
    ]);

    // Format data
    const dataByDate = {};
    engagementAgg.forEach(item => {
      if (!dataByDate[item._id.date]) {
        dataByDate[item._id.date] = { date: item._id.date, likes: 0, bookmarks: 0 };
      }
      if (item._id.event === 'like_blog') {
        dataByDate[item._id.date].likes = item.count;
      } else if (item._id.event === 'bookmark_blog') {
        dataByDate[item._id.date].bookmarks = item.count;
      }
    });

    res.json({
      period,
      data: Object.values(dataByDate),
      dateRange: { start, end }
    });
  } catch (error) {
    console.error('getEngagementBreakdown error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /stats/post-performance - Top performing posts
const getPostPerformance = async (req, res) => {
  try {
    const userId = req.user._id;
    const limit = Math.min(20, parseInt(req.query.limit || 10, 10));

    // Get all user posts with stats
    const posts = await Post.find({ user: userId })
      .select('_id title likes comments')
      .lean();

    if (posts.length === 0) {
      return res.json({ data: [] });
    }

    const postIds = posts.map(p => p._id);

    // Get view counts for each post
    const viewCounts = await Log.aggregate([
      {
        $match: {
          event: 'view_blog',
          'metadata.blog': { $in: postIds }
        }
      },
      {
        $group: {
          _id: '$metadata.blog',
          views: { $sum: 1 }
        }
      }
    ]);

    const viewsByPost = {};
    viewCounts.forEach(vc => {
      viewsByPost[vc._id.toString()] = vc.views;
    });

    // Combine data
    const performanceData = posts
      .map(post => ({
        _id: post._id,
        title: post.title,
        views: viewsByPost[post._id.toString()] || 0,
        likes: post.likes?.length || 0,
        comments: post.comments?.length || 0,
        engagement: (viewsByPost[post._id.toString()] || 0) + (post.likes?.length || 0) + (post.comments?.length || 0)
      }))
      .sort((a, b) => b.engagement - a.engagement)
      .slice(0, limit);

    res.json({ data: performanceData });
  } catch (error) {
    console.error('getPostPerformance error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /stats/engagement-heatmap - Activity by day of week and hour
const getEngagementHeatmap = async (req, res) => {
  try {
    const userId = req.user._id;
    const { start: rangeStart, end: rangeEnd } = getDateRange('weekly');

    // Get user's posts
    const posts = await Post.find({ user: userId }).select('_id');
    const postIds = posts.map(p => p._id);

    if (postIds.length === 0) {
      return res.json({ data: [] });
    }

    // Get all engagement activity
    const activityLogs = await Log.find({
      event: { $in: ['view_blog', 'like_blog', 'bookmark_blog'] },
      'metadata.blog': { $in: postIds },
      timestamp: { $gte: rangeStart, $lte: rangeEnd }
    }).select('timestamp').lean();

    // Group by day of week and hour
    const heatmap = {};
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        heatmap[`${day}-${hour}`] = 0;
      }
    }

    activityLogs.forEach(log => {
      const date = new Date(log.timestamp);
      const day = date.getDay();
      const hour = date.getHours();
      heatmap[`${day}-${hour}`]++;
    });

    res.json({
      data: Object.entries(heatmap).map(([key, count]) => {
        const [day, hour] = key.split('-').map(Number);
        return { day, hour, count };
      })
    });
  } catch (error) {
    console.error('getEngagementHeatmap error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export {
  getUserOverview,
  getViewsBreakdown,
  getEngagementBreakdown,
  getPostPerformance,
  getEngagementHeatmap
};
