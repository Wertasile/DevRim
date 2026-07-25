import * as d3 from 'd3';
import { Activity as ActivityIcon, ArrowLeft, ArrowRight, Eye, FileText, Heart, MessageSquare, TrendingUp } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import AnalyticsNav from '~/components/AnalyticsNav';
import Sidebar from '~/components/Sidebar';
import { useUser } from '~/context/userContext';
import { PERIOD_OPTIONS, formatDateParam, formatRangeLabel, getRange, isSameRange, shiftAnchor, type Period } from '~/utils/analytics';

const API_URL = import.meta.env.VITE_API_URL;

type ActivityResponse = {
  success: boolean;
  period: Period;
  range: {
    start: string;
    end: string;
  };
  summary: {
    totalActivity: number;
    contributions: number;
    replies: number;
    posts: number;
    views: number;
    likes: number;
  };
  series: Array<{
    key: string;
    label: string;
    posts: number;
    replies: number;
    contributions: number;
  }>;
  activity: Array<{
    id: string;
    type: 'post' | 'reply' | 'view' | 'like' | 'unlike';
    timestamp: string;
    title: string;
    detail: string;
    excerpt: string;
    post: {
      _id: string;
      title: string;
      summary: string;
      coverImage?: string;
      categories?: string[];
      user: {
        _id: string;
        name: string;
        picture?: string;
      } | null;
    } | null;
  }>;
};

const EMPTY_DATA: ActivityResponse = {
  success: true,
  period: 'week',
  range: { start: '', end: '' },
  summary: {
    totalActivity: 0,
    contributions: 0,
    replies: 0,
    posts: 0,
    views: 0,
    likes: 0,
  },
  series: [],
  activity: [],
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const activityStyleMap = {
  post: {
    icon: <FileText size={16} />,
    badge: 'Published',
    accent: 'bg-[#FFD8D8]',
  },
  reply: {
    icon: <MessageSquare size={16} />,
    badge: 'Reply',
    accent: 'bg-[#DCF7E7]',
  },
  view: {
    icon: <Eye size={16} />,
    badge: 'Read',
    accent: 'bg-[#FFE1C2]',
  },
  like: {
    icon: <Heart size={16} />,
    badge: 'Liked',
    accent: 'bg-[#D7F0FF]',
  },
  unlike: {
    icon: <Heart size={16} />,
    badge: 'Unlike',
    accent: 'bg-[#F5E3FF]',
  },
};

const ActivityPage = () => {
  const { user } = useUser();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const [data, setData] = useState<ActivityResponse>(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const chartRef = useRef<HTMLDivElement>(null);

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

    const loadActivity = async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({
          period,
          start: startParam,
          end: endParam,
          limit: '50',
        });

        const response = await fetch(`${API_URL}/logs/activity/${user._id}?${params.toString()}`, {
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
          setError(err instanceof Error ? err.message : 'Failed to load activity');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadActivity();

    return () => {
      ignore = true;
    };
  }, [user?._id, period, startParam, endParam]);

  useEffect(() => {
    if (!chartRef.current) return;

    const container = chartRef.current;
    const rows = data.series;

    const drawChart = () => {
      d3.select(container).selectAll('*').remove();

      if (!rows.length) {
        return;
      }

      const containerWidth = container.clientWidth || 920;
      const minimumWidth = period === 'year' ? 780 : rows.length * 52;
      const width = Math.max(containerWidth, minimumWidth);
      const height = 360;
      const margin = { top: 24, right: 32, bottom: 72, left: 56 };
      const innerWidth = width - margin.left - margin.right;
      const innerHeight = height - margin.top - margin.bottom;

      const svg = d3
        .select(container)
        .append('svg')
        .attr('width', width)
        .attr('height', height)
        .attr('role', 'img')
        .attr('aria-label', 'Line chart showing contribution rate across the selected period');

      const chart = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

      const x = d3
        .scalePoint<string>()
        .domain(rows.map((row) => row.key))
        .range([0, innerWidth])
        .padding(0.45);

      const y = d3
        .scaleLinear()
        .domain([0, d3.max(rows, (row) => row.contributions) || 1])
        .nice()
        .range([innerHeight, 0]);

      const line = d3
        .line<(typeof rows)[number]>()
        .defined((row) => Number.isFinite(row.contributions))
        .x((row) => x(row.key) ?? 0)
        .y((row) => y(row.contributions))
        .curve(d3.curveMonotoneX);

      chart
        .append('g')
        .attr('stroke', '#D4C7B5')
        .selectAll('line')
        .data(y.ticks(5))
        .join('line')
        .attr('x1', 0)
        .attr('x2', innerWidth)
        .attr('y1', (tick) => y(tick))
        .attr('y2', (tick) => y(tick));

      chart
        .append('g')
        .attr('transform', `translate(0, ${innerHeight})`)
        .call(
          d3
            .axisBottom(x)
            .tickSize(0)
            .tickFormat((value) => rows.find((row) => row.key === value)?.label || value)
        )
        .call((axis) => axis.select('.domain').attr('stroke', '#1F1F1F'))
        .call((axis) =>
          axis
            .selectAll('text')
            .attr('fill', '#43362B')
            .attr('font-size', 11)
            .attr('transform', period === 'month' ? 'rotate(-35)' : null)
            .style('text-anchor', period === 'month' ? 'end' : 'middle')
        );

      chart
        .append('g')
        .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('d')))
        .call((axis) => axis.select('.domain').attr('stroke', '#1F1F1F'))
        .call((axis) => axis.selectAll('text').attr('fill', '#43362B').attr('font-size', 11));

      chart
        .append('path')
        .datum(rows)
        .attr('fill', 'none')
        .attr('stroke', '#FF6B35')
        .attr('stroke-width', 4)
        .attr('stroke-linecap', 'round')
        .attr('stroke-linejoin', 'round')
        .attr('d', line);

      chart
        .append('path')
        .datum(rows)
        .attr('fill', 'rgba(255, 107, 53, 0.12)')
        .attr(
          'd',
          d3
            .area<(typeof rows)[number]>()
            .defined((row) => Number.isFinite(row.contributions))
            .x((row) => x(row.key) ?? 0)
            .y0(innerHeight)
            .y1((row) => y(row.contributions))
            .curve(d3.curveMonotoneX)
        );

      chart
        .selectAll('circle.point')
        .data(rows)
        .join('circle')
        .attr('class', 'point')
        .attr('cx', (row) => x(row.key) ?? 0)
        .attr('cy', (row) => y(row.contributions))
        .attr('r', 5)
        .attr('fill', '#FFF8EC')
        .attr('stroke', '#FF6B35')
        .attr('stroke-width', 3)
        .append('title')
        .text((row) => `${row.label}: ${row.contributions} contributions`);

      chart
        .selectAll('text.point-label')
        .data(rows.filter((row) => row.contributions > 0))
        .join('text')
        .attr('class', 'point-label')
        .attr('x', (row) => x(row.key) ?? 0)
        .attr('y', (row) => y(row.contributions) - 12)
        .attr('text-anchor', 'middle')
        .attr('fill', '#43362B')
        .attr('font-size', 11)
        .attr('font-weight', 600)
        .text((row) => row.contributions);
    };

    drawChart();
    window.addEventListener('resize', drawChart);

    return () => {
      window.removeEventListener('resize', drawChart);
      d3.select(container).selectAll('*').remove();
    };
  }, [data.series, period]);

  const cards = [
    {
      label: 'Contributions',
      value: data.summary.contributions,
      tone: 'posts plus replies in this period',
      icon: <TrendingUp size={18} />,
      accent: 'bg-[#FFE1C2]',
    },
    {
      label: 'Posts',
      value: data.summary.posts,
      tone: 'new posts you published',
      icon: <FileText size={18} />,
      accent: 'bg-[#FFD8D8]',
    },
    {
      label: 'Replies',
      value: data.summary.replies,
      tone: 'comments and replies you wrote',
      icon: <MessageSquare size={18} />,
      accent: 'bg-[#DCF7E7]',
    },
    {
      label: 'Activity',
      value: data.summary.totalActivity,
      tone: `${data.summary.views} reads and ${data.summary.likes} likes also recorded`,
      icon: <ActivityIcon size={18} />,
      accent: 'bg-[#D7F0FF]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F0E6] text-[#1F1F1F]">
      <div className="mx-auto flex max-w-[1600px] gap-6 px-6 py-8">
        <Sidebar />

        <main className="flex-1 space-y-6">
          <section className="overflow-hidden border-[3px] border-black bg-[#FDF8F1] shadow-[8px_8px_0_#1F1F1F]">
            <div className="grid gap-6 border-b-[3px] border-black bg-[linear-gradient(135deg,#FFB26B_0%,#FFD166_40%,#C4F1BE_100%)] p-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFF6E8] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
                  <ActivityIcon size={14} />
                  Activity Feed
                </div>
                <h1 className="max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
                  A running timeline of what you published, replied to, read, and liked.
                </h1>
                <p className="max-w-2xl text-sm font-medium text-[#3F332A] sm:text-base">
                  The line chart focuses on contribution rate only, so you can see when your posting and replying rhythm picks up or cools down.
                </p>
              </div>

              <div className="flex flex-col justify-between gap-4 border-[3px] border-black bg-[#FFF8EC] p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6D4E2A]">Selected Window</p>
                  <p className="mt-2 text-xl font-bold">{formatRangeLabel(selectedRange.start, selectedRange.end)}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm font-medium text-[#4B3B2A]">
                  <div className="border-2 border-black bg-[#FFFDF8] p-3">
                    <div className="text-xs uppercase tracking-[0.2em] text-[#8B6A47]">Periods</div>
                    <div className="mt-1 text-lg font-bold">{data.series.length}</div>
                  </div>
                  <div className="border-2 border-black bg-[#FFFDF8] p-3">
                    <div className="text-xs uppercase tracking-[0.2em] text-[#8B6A47]">Contributions</div>
                    <div className="mt-1 text-lg font-bold">{data.summary.contributions}</div>
                  </div>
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

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {cards.map((card) => (
                  <article key={card.label} className="border-[3px] border-black bg-[#FFFDF8] p-4 shadow-[5px_5px_0_#1F1F1F]">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A6249]">{card.label}</p>
                        <p className="mt-3 text-4xl font-black tabular-nums">{card.value}</p>
                      </div>
                      <div className={`flex h-11 w-11 items-center justify-center border-2 border-black ${card.accent}`}>
                        {card.icon}
                      </div>
                    </div>
                    <p className="mt-4 text-sm font-medium text-[#5F4B39]">{card.tone}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="border-[3px] border-black bg-[#FFF8EC] p-6 shadow-[8px_8px_0_#1F1F1F]">
            <div className="flex flex-col gap-4 border-b-[3px] border-dashed border-[#D5B995] pb-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A6249]">Line Chart</p>
                <h2 className="mt-2 text-2xl font-black">Contribution rate by {period === 'year' ? 'month' : 'day'}</h2>
                <p className="mt-2 max-w-2xl text-sm font-medium text-[#5B4837]">
                  Contributions count only posts and replies. Reads and likes stay in the activity feed, but they do not affect this chart.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFFCF5] px-3 py-2 text-sm font-semibold">
                <span className="h-3 w-8 border border-black bg-[#FF6B35]" />
                Contributions
              </div>
            </div>

            <div className="pt-6">
              {error && (
                <div className="border-[3px] border-black bg-[#FFD8D8] p-4 text-sm font-semibold text-[#6B1C1C]">
                  {error}
                </div>
              )}

              {loading && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold uppercase tracking-[0.2em] text-[#7A6249]">
                  Loading activity...
                </div>
              )}

              {!loading && !error && !user && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  Sign in to view your activity.
                </div>
              )}

              {!loading && !error && user && data.series.length === 0 && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  No activity landed in this period yet.
                </div>
              )}

              {!loading && !error && data.series.length > 0 && (
                <div className="space-y-4">
                  <div className="rounded-none border-2 border-dashed border-[#D5B995] bg-[#FFFCF5] p-4 text-sm font-medium text-[#5B4837]">
                    This line is built from <strong>{data.summary.posts}</strong> posts and <strong>{data.summary.replies}</strong> replies in the selected window.
                  </div>
                  <div className="overflow-x-auto">
                    <div ref={chartRef} className="min-h-[360px] min-w-full" />
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="border-[3px] border-black bg-[#FFF8EC] p-6 shadow-[8px_8px_0_#1F1F1F]">
            <div className="flex flex-col gap-2 border-b-[3px] border-dashed border-[#D5B995] pb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A6249]">Timeline</p>
              <h2 className="text-2xl font-black">Recent activity in this window</h2>
              <p className="max-w-2xl text-sm font-medium text-[#5B4837]">
                This feed blends contributions with reading and liking activity so you can see the full sequence of how you moved through the app.
              </p>
            </div>

            <div className="pt-6">
              {!loading && !error && user && data.activity.length === 0 && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  No recent activity items were found for this period.
                </div>
              )}

              {!loading && !error && data.activity.length > 0 && (
                <div className="space-y-4">
                  {data.activity.map((item) => {
                    const style = activityStyleMap[item.type];

                    return (
                      <article key={item.id} className="border-[3px] border-black bg-[#FFFDF8] p-5 shadow-[5px_5px_0_#1F1F1F]">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-3">
                              <div className={`flex h-11 w-11 items-center justify-center border-2 border-black ${style.accent}`}>
                                {style.icon}
                              </div>
                              <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFF8EC] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
                                {style.badge}
                              </div>
                              <div className="text-sm font-semibold text-[#6D5845]">{formatDateTime(item.timestamp)}</div>
                            </div>

                            <div>
                              <h3 className="text-xl font-black">{item.title}</h3>
                              <p className="mt-1 text-base font-semibold text-[#423426]">{item.detail}</p>
                            </div>

                            <p className="max-w-3xl text-sm leading-6 text-[#4F3F31]">
                              {item.excerpt || 'No additional preview was available for this activity item.'}
                            </p>
                          </div>

                          {item.post && (
                            <Link
                              to={`/blog/${item.post._id}`}
                              className="border-[3px] border-black bg-[#1F1F1F] px-4 py-2 text-sm font-semibold text-[#FFF8EC] hover:-translate-y-1 transition-transform duration-200"
                            >
                              Open Post
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default ActivityPage;
