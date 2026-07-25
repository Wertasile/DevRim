import { ArrowLeft, ArrowRight, BookOpenText, Clock3, Eye, Heart, MessageSquare } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import AnalyticsNav from '~/components/AnalyticsNav';
import Sidebar from '~/components/Sidebar';
import { useUser } from '~/context/userContext';
import { PERIOD_OPTIONS, formatDateParam, formatRangeLabel, getRange, isSameRange, shiftAnchor, type Period } from '~/utils/analytics';

const API_URL = import.meta.env.VITE_API_URL;

type ReadingHistoryResponse = {
  success: boolean;
  period: Period;
  range: {
    start: string;
    end: string;
  };
  summary: {
    totalReads: number;
    uniquePosts: number;
  };
  history: Array<{
    postId: string;
    views: number;
    firstViewedAt: string;
    lastViewedAt: string;
    post: {
      _id: string;
      title: string;
      summary: string;
      coverImage?: string;
      releaseDate?: string;
      categories?: string[];
      views: number;
      likesCount: number;
      commentsCount: number;
      user: {
        _id: string;
        name: string;
        picture?: string;
      } | null;
    };
  }>;
};

const EMPTY_DATA: ReadingHistoryResponse = {
  success: true,
  period: 'week',
  range: { start: '', end: '' },
  summary: {
    totalReads: 0,
    uniquePosts: 0,
  },
  history: [],
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const ReadingHistory = () => {
  const { user } = useUser();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const [data, setData] = useState<ReadingHistoryResponse>(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedRange = getRange(period, anchor);
  const currentRange = getRange(period, new Date());
  const startParam = formatDateParam(selectedRange.start);
  const endParam = formatDateParam(selectedRange.end);
  const isCurrentPeriod = isSameRange(selectedRange, currentRange);

  useEffect(() => {
    if (!user?._id) {
      setData(EMPTY_DATA);
      return;
    }

    let ignore = false;

    const loadHistory = async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({
          period,
          start: startParam,
          end: endParam,
          limit: '24',
        });

        const response = await fetch(`${API_URL}/logs/history/${user._id}?${params.toString()}`, {
          method: 'get',
          credentials: 'include',
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload?.message || payload?.error || `Server returned ${response.status}`);
        }

        if (!ignore) {
          setData(payload);
        }
      } catch (err) {
        if (!ignore) {
          setData(EMPTY_DATA);
          setError(err instanceof Error ? err.message : 'Failed to load reading history');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadHistory();

    return () => {
      ignore = true;
    };
  }, [user?._id, period, startParam, endParam]);

  const cards = [
    {
      label: 'Reads',
      value: data.summary.totalReads,
      tone: 'all reading events in this window',
      icon: <Eye size={18} />,
      accent: 'bg-[#FFE1C2]',
    },
    {
      label: 'Unique Posts',
      value: data.summary.uniquePosts,
      tone: 'distinct posts you opened',
      icon: <BookOpenText size={18} />,
      accent: 'bg-[#D7F0FF]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F0E6] text-[#1F1F1F]">
      <div className="mx-auto flex max-w-[1600px] gap-6 px-6 py-8">
        <Sidebar />

        <main className="flex-1 space-y-6">
          <section className="overflow-hidden border-[3px] border-black bg-[#FDF8F1] shadow-[8px_8px_0_#1F1F1F]">
            <div className="grid gap-6 border-b-[3px] border-black bg-[linear-gradient(135deg,#C2E7FF_0%,#FEC72F_55%,#FFF0C8_100%)] p-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFF6E8] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
                  <BookOpenText size={14} />
                  Reading Trail
                </div>
                <h1 className="max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
                  A clean history of the posts you actually spent time reading.
                </h1>
                <p className="max-w-2xl text-sm font-medium text-[#3F332A] sm:text-base">
                  History is grouped by post, so repeat reads stay visible without turning the page into a noisy log dump.
                </p>
              </div>

              <div className="flex flex-col justify-between gap-4 border-[3px] border-black bg-[#FFF8EC] p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6D4E2A]">Selected Window</p>
                  <p className="mt-2 text-xl font-bold">{formatRangeLabel(selectedRange.start, selectedRange.end)}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm font-medium text-[#4B3B2A]">
                  {cards.map((card) => (
                    <div key={card.label} className="border-2 border-black bg-[#FFFDF8] p-3">
                      <div className="text-xs uppercase tracking-[0.2em] text-[#8B6A47]">{card.label}</div>
                      <div className="mt-1 text-lg font-bold">{card.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <AnalyticsNav />

              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap gap-3">
                  {PERIOD_OPTIONS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => {
                        setPeriod(option.key);
                        setAnchor(new Date());
                      }}
                      className={`min-w-[150px] border-[3px] border-black px-4 py-3 text-left transition-transform duration-200 ${
                        period === option.key
                          ? 'bg-[#1F1F1F] text-[#FFF8EC] -translate-y-1'
                          : 'bg-[#FFF8EC] hover:-translate-y-1'
                      }`}
                      aria-pressed={period === option.key}
                    >
                      <div className="text-base font-bold">{option.label}</div>
                      <div className={`text-xs uppercase tracking-[0.2em] ${period === option.key ? 'text-[#FFD9A8]' : 'text-[#7A6249]'}`}>
                        {option.subtitle}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAnchor(shiftAnchor(period, selectedRange.start, 'previous'))}
                    className="inline-flex items-center gap-2 border-[3px] border-black bg-[#FFF8EC] px-4 py-3 font-semibold hover:-translate-y-1 transition-transform duration-200"
                  >
                    <ArrowLeft size={16} />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnchor(shiftAnchor(period, selectedRange.start, 'next'))}
                    disabled={isCurrentPeriod}
                    className={`inline-flex items-center gap-2 border-[3px] border-black px-4 py-3 font-semibold transition-transform duration-200 ${
                      isCurrentPeriod
                        ? 'cursor-not-allowed bg-[#EADFD2] text-[#8A7764]'
                        : 'bg-[#FFF8EC] hover:-translate-y-1'
                    }`}
                  >
                    Next
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="border-[3px] border-black bg-[#FFF8EC] p-6 shadow-[8px_8px_0_#1F1F1F]">
            <div className="flex flex-col gap-2 border-b-[3px] border-dashed border-[#D5B995] pb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A6249]">Reading History</p>
              <h2 className="text-2xl font-black">Most recently read posts in this period</h2>
              <p className="max-w-2xl text-sm font-medium text-[#5B4837]">
                Each card shows how often you returned to a post and when you first and last viewed it inside the selected window.
              </p>
            </div>

            <div className="pt-6">
              {error && (
                <div className="border-[3px] border-black bg-[#FFD8D8] p-4 text-sm font-semibold text-[#6B1C1C]">
                  {error}
                </div>
              )}

              {loading && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold uppercase tracking-[0.2em] text-[#7A6249]">
                  Loading reading history...
                </div>
              )}

              {!loading && !error && !user && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  Sign in to view your reading history.
                </div>
              )}

              {!loading && !error && user && data.history.length === 0 && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  No posts were read in this period yet.
                </div>
              )}

              {!loading && !error && data.history.length > 0 && (
                <div className="grid gap-4 xl:grid-cols-2">
                  {data.history.map((item) => (
                    <article key={item.postId} className="overflow-hidden border-[3px] border-black bg-[#FFFDF8] shadow-[5px_5px_0_#1F1F1F]">
                      <div className="grid md:grid-cols-[220px_1fr]">
                        <div className="min-h-[220px] border-b-[3px] border-black bg-[#F0E4D4] md:border-b-0 md:border-r-[3px]">
                          {item.post.coverImage ? (
                            <img src={item.post.coverImage} alt={item.post.title} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full min-h-[220px] items-center justify-center bg-[linear-gradient(135deg,#FEC72F_0%,#FFD9A8_100%)] p-6 text-center text-lg font-black">
                              {item.post.title}
                            </div>
                          )}
                        </div>

                        <div className="space-y-4 p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-2">
                              <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFF8EC] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
                                <Clock3 size={13} />
                                Viewed {item.views} {item.views === 1 ? 'time' : 'times'}
                              </div>
                              <Link to={`/blog/${item.post._id}`} className="block text-2xl font-black hover:underline">
                                {item.post.title}
                              </Link>
                              {item.post.user && (
                                <p className="text-sm font-medium text-[#6D5845]">by {item.post.user.name}</p>
                              )}
                            </div>

                            <Link
                              to={`/blog/${item.post._id}`}
                              className="border-[3px] border-black bg-[#1F1F1F] px-4 py-2 text-sm font-semibold text-[#FFF8EC] hover:-translate-y-1 transition-transform duration-200"
                            >
                              Open Post
                            </Link>
                          </div>

                          <p className="text-sm leading-6 text-[#4F3F31]">
                            {item.post.summary || 'No summary available for this post yet.'}
                          </p>

                          <div className="flex flex-wrap gap-2">
                            {(item.post.categories || []).slice(0, 4).map((category) => (
                              <span
                                key={category}
                                className="border-2 border-black bg-[#FFF1CF] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]"
                              >
                                {category}
                              </span>
                            ))}
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="border-2 border-dashed border-[#D5B995] bg-[#FFFCF5] p-3 text-sm font-medium text-[#5B4837]">
                              <div className="text-xs uppercase tracking-[0.18em] text-[#8B6A47]">First viewed</div>
                              <div className="mt-1 font-bold">{formatDateTime(item.firstViewedAt)}</div>
                            </div>
                            <div className="border-2 border-dashed border-[#D5B995] bg-[#FFFCF5] p-3 text-sm font-medium text-[#5B4837]">
                              <div className="text-xs uppercase tracking-[0.18em] text-[#8B6A47]">Last viewed</div>
                              <div className="mt-1 font-bold">{formatDateTime(item.lastViewedAt)}</div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div className="border-2 border-black bg-[#FFE1C2] p-3 text-sm font-semibold">
                              <div className="inline-flex items-center gap-2 text-[#73492C]">
                                <Eye size={14} />
                                Views
                              </div>
                              <div className="mt-2 text-2xl font-black">{item.post.views}</div>
                            </div>
                            <div className="border-2 border-black bg-[#D7F0FF] p-3 text-sm font-semibold">
                              <div className="inline-flex items-center gap-2 text-[#20516D]">
                                <Heart size={14} />
                                Likes
                              </div>
                              <div className="mt-2 text-2xl font-black">{item.post.likesCount}</div>
                            </div>
                            <div className="border-2 border-black bg-[#DCF7E7] p-3 text-sm font-semibold">
                              <div className="inline-flex items-center gap-2 text-[#1D6143]">
                                <MessageSquare size={14} />
                                Comments
                              </div>
                              <div className="mt-2 text-2xl font-black">{item.post.commentsCount}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default ReadingHistory;
