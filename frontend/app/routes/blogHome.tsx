import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Heart, MessageCircle, Plus, Share2, Sparkles, Users as UsersIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import getUserCommunities from '~/apiCalls/Community/getUserCommunities';
import Sidebar from '~/components/Sidebar';
import { BlogPostCardSkeleton, CommunityCardSkeleton, Skeleton } from '~/components/SkeletonLoader';
import WelcomeScreen from '~/components/WelcomeScreen';
import { useUser } from '~/context/userContext';
import type { Blog, Community, Trending } from '~/types/types';

const API_URL = import.meta.env.VITE_API_URL;

type FeedSection = 'Recent' | 'Popular' | 'Search Results';

const formatCompactNumber = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toString();
};

const formatRelativeTime = (dateString?: string) => {
  if (!dateString) return 'Recently';

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Recently';

  const diff = Date.now() - date.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

const getCommunityImage = (community?: Community) => community?.picture || '/Images/HomePage/gsap-bg.png';

const getPostImage = (post?: Blog, fallbackIndex = 0) => {
  if (post?.coverImage) return post.coverImage;

  const fallbacks = [
    '/Images/HomePage/gsap-bg.png',
    '/Images/HomePage/cloud-gaming.png',
    '/Images/HomePage/profilePicture.jpg',
  ];

  return fallbacks[fallbackIndex % fallbacks.length];
};

const DashboardCommunityChip = ({ community, isJoin }: { community?: Community; isJoin?: boolean }) => {
  if (isJoin) {
    return (
      <button
        type="button"
        className="flex min-w-[108px] flex-col items-center gap-3 text-center text-[#9d9ba6]"
        onClick={() => {
          window.location.href = '/community';
        }}
      >
        <div className="flex h-[96px] w-[96px] items-center justify-center rounded-[1.45rem] border-[4px] border-dashed border-[#2e2e32] bg-white shadow-[6px_6px_0_rgba(46,46,50,0.12)]">
          <Plus size={28} />
        </div>
        <span className="text-[0.95rem] font-extrabold uppercase tracking-[-0.02em]">Join New</span>
      </button>
    );
  }

  if (!community) return null;

  return (
      <button
        type="button"
      className="flex min-w-[108px] flex-col items-center gap-3 text-center"
      onClick={() => {
        window.location.href = `/community/${community._id}`;
      }}
    >
      <div className="h-[96px] w-[96px] overflow-hidden rounded-[1.45rem] border-[4px] border-[#2e2e32] bg-white shadow-[6px_6px_0_rgba(46,46,50,0.12)]">
        <img src={getCommunityImage(community)} alt={community.title} className="h-full w-full object-cover" />
      </div>
      <span className="max-w-[110px] text-[0.88rem] font-extrabold uppercase leading-tight tracking-[-0.03em] text-[#2e2e32]">
        {community.title}
      </span>
    </button>
  );
};

const DashboardTrendPostCard = ({ post, label = 'Gaming' }: { post?: Blog; label?: string }) => {
  if (!post) return null;

  return (
    <article
      className="border-[4px] border-[#2e2e32] bg-white p-5 shadow-[8px_8px_0_rgba(46,46,50,0.12)]"
      onClick={() => {
        window.location.href = `/blog/${post._id}`;
      }}
    >
      <div className="mb-4 inline-flex bg-[#fed023] px-3 py-1 text-[0.82rem] font-extrabold uppercase tracking-[0.08em] text-[#2e2e32]">
        {label}
      </div>
      <h3 className="mb-5 text-[1.84rem] font-extrabold italic uppercase leading-[1.08] tracking-[-0.05em] text-[#2e2e32]">
        {post.title}
      </h3>
      <div className="flex items-center gap-7 border-t-[3px] border-[#ece8ef] pt-3 text-[1.05rem] font-extrabold text-[#2e2e32]">
        <span className="flex items-center gap-2 text-[#ff5a3d]">
          <Heart size={22} fill="currentColor" />
          <span className="text-[#2e2e32]">{formatCompactNumber(post.likes?.length || 0)}</span>
        </span>
        <span className="flex items-center gap-2">
          <MessageCircle size={22} />
          {formatCompactNumber(post.comments?.length || 0)}
        </span>
        <span className="flex items-center gap-2">
          <Share2 size={22} />
          3.1k
        </span>
      </div>
    </article>
  );
};

const DashboardTrendCommunityCard = ({ community, accent = '#ff5a3d' }: { community?: Community; accent?: string }) => {
  if (!community) return null;

  return (
    <article
      className="flex items-center gap-4 border-[4px] border-[#2e2e32] bg-white p-4 shadow-[8px_8px_0_rgba(46,46,50,0.12)]"
      onClick={() => {
        window.location.href = `/community/${community._id}`;
      }}
    >
      <div
        className="flex h-[64px] w-[64px] items-center justify-center overflow-hidden border-[4px] border-[#2e2e32]"
        style={{ background: accent }}
      >
        {community.picture ? (
          <img src={community.picture} alt={community.title} className="h-full w-full object-cover" />
        ) : (
          <UsersIcon size={26} className="text-[#2e2e32]" />
        )}
      </div>
      <div className="min-w-0">
        <div className="text-[0.92rem] font-extrabold uppercase tracking-[0.08em]" style={{ color: accent }}>
          {community.topics?.[0] || 'Design'}
        </div>
        <h4 className="truncate text-[1.28rem] font-extrabold uppercase leading-tight tracking-[-0.04em] text-[#2e2e32]">
          {community.title}
        </h4>
        <p className="text-[1rem] font-semibold text-[#7a7784]">
          {formatCompactNumber(community.members?.length || 0)} active
        </p>
      </div>
    </article>
  );
};

const DashboardMiniStoryCard = ({ post, variant = 'yellow' }: { post?: Blog; variant?: 'yellow' | 'peach' }) => {
  if (!post) return null;

  const image = getPostImage(post, variant === 'yellow' ? 1 : 2);
  const imageClass =
    variant === 'yellow'
      ? 'bg-[#fed023]'
      : 'bg-[linear-gradient(180deg,#f7f4ef_0%,#f5dcc0_100%)]';

  return (
    <article
      className="overflow-hidden border-[4px] border-[#2e2e32] bg-white shadow-[8px_8px_0_rgba(46,46,50,0.12)]"
      onClick={() => {
        window.location.href = `/blog/${post._id}`;
      }}
    >
      <div className={`h-[360px] ${imageClass}`}>
        <img src={image} alt={post.title} className="h-full w-full object-cover" />
      </div>
      <div className="border-t-[4px] border-[#2e2e32] p-6">
        <h3 className="mb-2 text-[1.55rem] font-extrabold uppercase leading-tight tracking-[-0.05em] text-[#2e2e32]">
          {post.title}
        </h3>
        <p className="max-w-[20ch] text-[1.05rem] font-semibold leading-snug text-[#6e6b78]">
          {post.summary}
        </p>
      </div>
    </article>
  );
};

const DashboardStatsCard = ({ views, likes }: { views: number; likes: number }) => {
  const bars = [32, 58, 44, 78, 52, 92];
  const colors = ['#ff5a3d', '#3df57a', '#fed023', '#ff5a3d', '#3df57a', '#fed023'];

  return (
    <section className="border-[4px] border-[#2e2e32] bg-white p-7 shadow-[8px_8px_0_rgba(46,46,50,0.12)]">
      <div className="mb-8 text-[1rem] font-extrabold uppercase tracking-[0.12em] text-[#2e2e32]">This Week</div>
      <div className="mb-8 flex h-[170px] items-end justify-between gap-3 border-b-[4px] border-[#2e2e32] pb-9">
        {bars.map((height, index) => (
          <div
            key={index}
            className="w-full border-[4px] border-[#2e2e32]"
            style={{ height: `${height}%`, background: colors[index] }}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-8">
        <div>
          <div className="text-[4rem] font-extrabold leading-none tracking-[-0.07em] text-[#2e2e32]">
            {formatCompactNumber(views)}
          </div>
          <div className="mt-2 text-[1rem] font-extrabold uppercase tracking-[0.08em] text-[#7a7784]">Views</div>
        </div>
        <div>
          <div className="text-[4rem] font-extrabold leading-none tracking-[-0.07em] text-[#2e2e32]">
            {formatCompactNumber(likes)}
          </div>
          <div className="mt-2 text-[1rem] font-extrabold uppercase tracking-[0.08em] text-[#7a7784]">Likes</div>
        </div>
      </div>
    </section>
  );
};

export default function BlogHome() {
  const { user, isLoading: userLoading } = useUser();

  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [recommendations, setRecommendations] = useState<Blog[]>([]);
  const [trending, setTrending] = useState<Trending[]>([]);
  const [searchResults, setSearchResults] = useState<Blog[]>([]);
  const [section, setSection] = useState<FeedSection>('Recent');
  const [userCommunities, setUserCommunities] = useState<Community[]>([]);
  const [trendingCommunities, setTrendingCommunities] = useState<Community[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingTrending, setIsLoadingTrending] = useState(true);
  const [isLoadingCommunities, setIsLoadingCommunities] = useState(true);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(true);

  const location = useLocation();

  useEffect(() => {
    if (location.state?.section === 'Search Results') {
      setSection('Search Results');
    }

    if (location.state?.searchResults) {
      setSearchResults(location.state.searchResults);
    }
  }, [location.state]);

  useEffect(() => {
    if (!user?._id) return;

    getUserCommunities(user._id)
      .then((data: Community[]) => {
        setUserCommunities(data);
      })
      .catch((err) => {
        console.error(err);
      });
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const getBlogs = async () => {
      try {
        const response = await fetch(`${API_URL}/posts/`, {
          method: 'get',
          credentials: 'include',
        });
        const data = await response.json();
        setBlogs(data);
      } catch (err) {
        console.error('Failed to fetch blogs:', err);
        setBlogs([]);
      } finally {
        setIsLoading(false);
      }
    };

    const getRecommendations = async () => {
      setIsLoadingRecommendations(true);
      try {
        const response = await fetch(`${API_URL}/analytics/recommendations`, {
          method: 'get',
          credentials: 'include',
        });
        const data = await response.json();
        setRecommendations(data);
      } catch (err) {
        console.error(err);
        setRecommendations([]);
      } finally {
        setIsLoadingRecommendations(false);
      }
    };

    const getTrending = async () => {
      setIsLoadingTrending(true);
      try {
        const response = await fetch(`${API_URL}/analytics/trending`, {
          method: 'get',
          credentials: 'include',
        });
        const data = await response.json();
        setTrending(data);
      } catch (err) {
        console.error('Failed to fetch trending:', err);
        setTrending([]);
      } finally {
        setIsLoadingTrending(false);
      }
    };

    const getTrendingCommunities = async () => {
      setIsLoadingCommunities(true);
      try {
        const response = await fetch(`${API_URL}/communities/`, {
          method: 'get',
          credentials: 'include',
        });
        const data: Community[] = await response.json();

        const sorted = [...data].sort((a, b) => {
          const aScore = (a.members?.length || 0) * 2 + (a.posts?.length || 0);
          const bScore = (b.members?.length || 0) * 2 + (b.posts?.length || 0);
          return bScore - aScore;
        });

        setTrendingCommunities(sorted.slice(0, 5));
      } catch (err) {
        console.error('Failed to fetch trending communities:', err);
        setTrendingCommunities([]);
      } finally {
        setIsLoadingCommunities(false);
      }
    };

    getBlogs();
    getTrending();
    getRecommendations();
    getTrendingCommunities();
  }, [user]);

  const activeFeed = useMemo(() => {
    if (section === 'Search Results') return searchResults;
    if (section === 'Popular') return recommendations;
    return blogs;
  }, [blogs, recommendations, searchResults, section]);

  const heroPost = activeFeed[0] || recommendations[0] || blogs[0];
  const bottomPosts = activeFeed.slice(1, 3).length ? activeFeed.slice(1, 3) : blogs.slice(1, 3);
  const trendPosts = (trending?.[0]?.posts ?? []).map((item) => item.blog).filter(Boolean).slice(0, 2);
  const sideCommunities = trendingCommunities.slice(0, 2);
  const viewsTotal = activeFeed.reduce((sum, post) => sum + (post.comments?.length || 0) * 25 + (post.likes?.length || 0) * 40, 0);
  const likesTotal = activeFeed.reduce((sum, post) => sum + (post.likes?.length || 0), 0);

  if (userLoading) {
    return (
      <div className="min-h-screen">
        <div className="grid gap-8 xl:grid-cols-[auto_minmax(0,1fr)]">
          <Sidebar />
          <div className="grid gap-8 px-6 py-8 xl:px-10">
            <Skeleton width={260} height={36} />
            <div className="flex gap-4">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} width={96} height={120} rounded />
              ))}
            </div>
            <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
              <BlogPostCardSkeleton />
              <div className="flex flex-col gap-6">
                <Skeleton width="100%" height={170} rounded />
                <CommunityCardSkeleton />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <WelcomeScreen />;
  }

  return (
    <div className="min-h-screen">
      <div className="grid xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-0">
        <div>
          <Sidebar />
        </div>

        <main className="px-5 pb-10 pt-7 xl:px-9 xl:pt-8">
          <div className="mx-auto max-w-[1480px]">
            <section className="mb-12">
              <div className="mb-7 flex items-center justify-between gap-4">
                <h1 className="text-[3.05rem] font-extrabold uppercase leading-none tracking-[-0.08em] text-[#2e2e32] xl:text-[3.35rem]">
                  My Communities
                </h1>
                <button
                  type="button"
                  className="text-[1rem] font-extrabold uppercase underline underline-offset-4 xl:text-[1.08rem]"
                  onClick={() => {
                    window.location.href = '/community';
                  }}
                >
                  View All
                </button>
              </div>

              <div className="flex gap-7 overflow-x-auto pb-2">
                {userCommunities.slice(0, 6).map((community) => (
                  <DashboardCommunityChip key={community._id} community={community} />
                ))}
                <DashboardCommunityChip isJoin />
              </div>
            </section>

            <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_390px] 2xl:grid-cols-[minmax(0,1fr)_410px]">
              <section>
                <div className="mb-7 flex flex-wrap items-center justify-between gap-5">
                  <h2 className="text-[3.7rem] font-extrabold uppercase leading-none tracking-[-0.08em] text-[#2e2e32] xl:text-[4.2rem]">
                    Main Feed
                  </h2>

                  <div className="flex gap-4" role="tablist" aria-label="Feed filters">
                    {(['Recent', 'Popular'] as const).map((item, index) => (
                      <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={section === item}
                        className={`min-w-[154px] border-[4px] px-7 py-3.5 text-[1.02rem] font-extrabold uppercase tracking-[-0.03em] shadow-[6px_6px_0_rgba(46,46,50,0.12)] transition-transform hover:translate-y-[2px] ${
                          section === item
                            ? 'border-[#2e2e32] bg-[#3df57a] text-[#2e2e32]'
                            : 'border-[#2e2e32] bg-white text-[#2e2e32]'
                        }`}
                        onClick={() => setSection(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {isLoading || isLoadingRecommendations ? (
                  <BlogPostCardSkeleton />
                ) : heroPost ? (
                  <article
                    className="overflow-hidden border-[4px] border-[#2e2e32] bg-white shadow-[8px_8px_0_rgba(46,46,50,0.12)]"
                    onClick={() => {
                      window.location.href = `/blog/${heroPost._id}`;
                    }}
                  >
                    <div className="h-[470px] border-b-[4px] border-[#2e2e32] bg-[#c6d4c6] xl:h-[500px] 2xl:h-[530px]">
                      <img src={getPostImage(heroPost)} alt={heroPost.title} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-7 xl:p-8">
                      <div className="mb-5 flex items-center gap-4">
                        <div className="h-[52px] w-[52px] overflow-hidden rounded-full border-[3px] border-[#2e2e32] bg-[#f2e1bc]">
                          <img src={heroPost.user.picture} alt={heroPost.user.name} className="h-full w-full object-cover" />
                        </div>
                        <div>
                          <div className="text-[1.1rem] font-extrabold text-[#2e2e32]">{heroPost.user.name}</div>
                          <div className="text-[0.98rem] font-semibold text-[#8c8895]">
                            {formatRelativeTime(heroPost.releaseDate)}
                          </div>
                        </div>
                      </div>

                      <h3 className="mb-5 max-w-[14ch] text-[3.5rem] font-extrabold italic uppercase leading-[0.98] tracking-[-0.07em] text-[#2e2e32] xl:text-[3.85rem] 2xl:text-[4.1rem]">
                        {heroPost.title}
                      </h3>
                      <p className="mb-8 max-w-[30ch] text-[1.2rem] font-semibold leading-relaxed text-[#6e6b78] xl:text-[1.28rem]">
                        {heroPost.summary}
                      </p>

                      <div className="flex items-center gap-9 border-t-[4px] border-[#ece8ef] pt-5 text-[1.12rem] font-extrabold text-[#2e2e32] xl:text-[1.18rem]">
                        <span className="flex items-center gap-3 text-[#ff5a3d]">
                          <Heart size={26} fill="currentColor" />
                          <span className="text-[#2e2e32]">{formatCompactNumber(heroPost.likes?.length || 0)}</span>
                        </span>
                        <span className="flex items-center gap-3">
                          <MessageCircle size={26} />
                          {formatCompactNumber(heroPost.comments?.length || 0)}
                        </span>
                        <span className="flex items-center gap-3">
                          <Share2 size={26} />
                          3.1k
                        </span>
                      </div>
                    </div>
                  </article>
                ) : (
                  <div className="border-[4px] border-[#2e2e32] bg-white p-8 text-[1.1rem] font-semibold text-[#6e6b78] shadow-[8px_8px_0_rgba(46,46,50,0.12)]">
                    No posts available yet.
                  </div>
                )}

                <div className="mt-11 grid gap-8 md:grid-cols-2">
                  <DashboardMiniStoryCard post={bottomPosts[0]} variant="yellow" />
                  <DashboardMiniStoryCard post={bottomPosts[1]} variant="peach" />
                </div>
              </section>

              <aside className="flex flex-col gap-9 pt-[4.8rem] xl:pt-[5.3rem]">
                <section>
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <h2 className="text-[2.55rem] font-extrabold uppercase leading-none tracking-[-0.07em] text-[#2e2e32]">
                      Trending Posts
                    </h2>
                    <Flame size={34} className="text-[#fed023]" fill="currentColor" />
                  </div>

                  <div className="flex flex-col gap-6">
                    {isLoadingTrending ? (
                      <>
                        <BlogPostCardSkeleton />
                        <BlogPostCardSkeleton />
                      </>
                    ) : (
                      <>
                        <DashboardTrendPostCard post={trendPosts[0] || heroPost} />
                        <DashboardTrendPostCard post={trendPosts[1] || bottomPosts[0]} />
                      </>
                    )}
                  </div>
                </section>

                <section>
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <h2 className="text-[2.28rem] font-extrabold uppercase leading-none tracking-[-0.07em] text-[#2e2e32]">
                      Trending Communities
                    </h2>
                    <Sparkles size={30} className="text-[#ff5a3d]" fill="currentColor" />
                  </div>

                  <div className="flex flex-col gap-5">
                    {isLoadingCommunities ? (
                      <>
                        <CommunityCardSkeleton />
                        <CommunityCardSkeleton />
                      </>
                    ) : (
                      <>
                        <DashboardTrendCommunityCard community={sideCommunities[0]} accent="#ff5a3d" />
                        <DashboardTrendCommunityCard community={sideCommunities[1]} accent="#3df57a" />
                      </>
                    )}
                  </div>
                </section>

                <DashboardStatsCard views={viewsTotal || 1200} likes={likesTotal || 200} />
              </aside>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
