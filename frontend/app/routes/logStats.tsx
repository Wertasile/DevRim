import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ArrowLeft, ArrowRight, BarChart3, Eye, FileText, Heart, MessageSquare } from 'lucide-react';
import AnalyticsNav from '~/components/AnalyticsNav';
import Sidebar from '~/components/Sidebar';
import { useUser } from '~/context/userContext';

const API_URL = import.meta.env.VITE_API_URL;

type Period = 'week' | 'month' | 'year';
type ChartMetric = 'views' | 'likes' | 'comments' | 'posts';

type Summary = {
  views: number;
  likes: number;
  comments: number;
  posts: number;
  commentsMade: number;
  commentsReceived: number;
};

type SeriesBucket = {
  key: string;
  label: string;
  views: number;
  likes: number;
  comments: number;
  posts: number;
  commentsMade: number;
  commentsReceived: number;
  total: number;
};

type PeriodStatsResponse = {
  success: boolean;
  period: Period;
  range: {
    start: string;
    end: string;
  };
  summary: Summary;
  series: SeriesBucket[];
};

const PERIOD_OPTIONS: Array<{ key: Period; label: string; subtitle: string }> = [
  { key: 'week', label: 'Weekly', subtitle: 'Day by day' },
  { key: 'month', label: 'Monthly', subtitle: 'Daily rollup' },
  { key: 'year', label: 'Yearly', subtitle: 'Month by month' },
];

const CHART_METRICS: Array<{ key: ChartMetric; label: string; color: string }> = [
  { key: 'views', label: 'Views', color: '#F97316' },
  { key: 'likes', label: 'Likes', color: '#0EA5E9' },
  { key: 'comments', label: 'Comments', color: '#22C55E' },
  { key: 'posts', label: 'Posts', color: '#EF4444' },
];

const EMPTY_SUMMARY: Summary = {
  views: 0,
  likes: 0,
  comments: 0,
  posts: 0,
  commentsMade: 0,
  commentsReceived: 0,
};

const startOfLocalDay = (date: Date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

const getRange = (period: Period, anchor: Date) => {
  const date = startOfLocalDay(anchor);

  if (period === 'month') {
    return {
      start: new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0),
      end: new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999),
    };
  }

  if (period === 'year') {
    return {
      start: new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0),
      end: new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999),
    };
  }

  const day = date.getDay();
  const mondayOffset = (day + 6) % 7;
  const start = new Date(date);
  start.setDate(date.getDate() - mondayOffset);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return { start, end };
};

const formatDateParam = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatRangeLabel = (start: Date, end: Date) => {
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${start.toLocaleDateString(undefined, options)} - ${end.toLocaleDateString(undefined, options)}`;
};

const isSameRange = (first: { start: Date; end: Date }, second: { start: Date; end: Date }) =>
  formatDateParam(first.start) === formatDateParam(second.start) &&
  formatDateParam(first.end) === formatDateParam(second.end);

const shiftAnchor = (period: Period, rangeStart: Date, direction: 'previous' | 'next') => {
  const offset = direction === 'next' ? 1 : -1;
  const nextAnchor = startOfLocalDay(rangeStart);

  if (period === 'week') {
    nextAnchor.setDate(nextAnchor.getDate() + offset * 7);
  } else if (period === 'month') {
    nextAnchor.setMonth(nextAnchor.getMonth() + offset);
  } else {
    nextAnchor.setFullYear(nextAnchor.getFullYear() + offset);
  }

  return nextAnchor;
};

const LogStats = () => {
  const { user } = useUser();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const [stats, setStats] = useState<PeriodStatsResponse | null>(null);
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
      setStats(null);
      return;
    }

    let ignore = false;

    const loadStats = async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({
          period,
          start: startParam,
          end: endParam,
        });

        const response = await fetch(`${API_URL}/logs/stats/${user._id}/period?${params.toString()}`, {
          method: 'get',
          credentials: 'include',
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload?.message || payload?.error || `Server returned ${response.status}`);
        }

        if (!ignore) {
          setStats(payload);
        }
      } catch (err) {
        if (!ignore) {
          setStats(null);
          setError(err instanceof Error ? err.message : 'Failed to load stats');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadStats();

    return () => {
      ignore = true;
    };
  }, [user?._id, period, startParam, endParam]);

  useEffect(() => {
    if (!chartRef.current) return;

    const container = chartRef.current;
    const rows = stats?.series ?? [];

    const drawChart = () => {
      d3.select(container).selectAll('*').remove();

      if (!rows.length) {
        return;
      }

      const containerWidth = container.clientWidth || 900;
      const minimumWidth = period === 'year' ? 760 : rows.length * 48;
      const width = Math.max(containerWidth, minimumWidth);
      const height = 380;
      const margin = { top: 24, right: 24, bottom: 72, left: 56 };
      const innerWidth = width - margin.left - margin.right;
      const innerHeight = height - margin.top - margin.bottom;

      const svg = d3
        .select(container)
        .append('svg')
        .attr('width', width)
        .attr('height', height)
        .attr('role', 'img')
        .attr('aria-label', 'Stacked bar chart showing views, likes, comments, and posts across the selected period');

      const chart = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

      const x = d3
        .scaleBand<string>()
        .domain(rows.map((row) => row.key))
        .range([0, innerWidth])
        .padding(period === 'year' ? 0.28 : 0.18);

      const y = d3
        .scaleLinear()
        .domain([0, d3.max(rows, (row) => row.total) || 1])
        .nice()
        .range([innerHeight, 0]);

      const color = d3
        .scaleOrdinal<string, string>()
        .domain(CHART_METRICS.map((metric) => metric.key))
        .range(CHART_METRICS.map((metric) => metric.color));

      const stackedSeries = d3
        .stack<SeriesBucket>()
        .keys(CHART_METRICS.map((metric) => metric.key))(rows);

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

      const layers = chart
        .selectAll('g.layer')
        .data(stackedSeries)
        .join('g')
        .attr('class', 'layer')
        .attr('fill', (layer) => color(layer.key));

      layers
        .selectAll('rect')
        .data((layer) =>
          layer.map((segment) => ({
            key: layer.key as ChartMetric,
            row: segment.data,
            y0: segment[0],
            y1: segment[1],
          }))
        )
        .join('rect')
        .attr('x', (segment) => x(segment.row.key) ?? 0)
        .attr('y', (segment) => y(segment.y1))
        .attr('height', (segment) => Math.max(0, y(segment.y0) - y(segment.y1)))
        .attr('width', x.bandwidth())
        .attr('rx', 4)
        .append('title')
        .text((segment) => {
          const metricLabel = CHART_METRICS.find((metric) => metric.key === segment.key)?.label || segment.key;
          return `${segment.row.label}: ${metricLabel} ${segment.row[segment.key]}`;
        });

      chart
        .selectAll('text.total-label')
        .data(rows.filter((row) => row.total > 0))
        .join('text')
        .attr('class', 'total-label')
        .attr('x', (row) => (x(row.key) ?? 0) + x.bandwidth() / 2)
        .attr('y', (row) => y(row.total) - 8)
        .attr('text-anchor', 'middle')
        .attr('fill', '#43362B')
        .attr('font-size', 11)
        .attr('font-weight', 600)
        .text((row) => row.total);
    };

    drawChart();
    window.addEventListener('resize', drawChart);

    return () => {
      window.removeEventListener('resize', drawChart);
      d3.select(container).selectAll('*').remove();
    };
  }, [stats, period]);

  const summary = stats?.summary ?? EMPTY_SUMMARY;

  const statCards = [
    {
      key: 'views',
      label: 'Views',
      value: summary.views,
      tone: 'on your posts',
      icon: <Eye size={18} />,
      accent: 'bg-[#FFE1C2]',
    },
    {
      key: 'likes',
      label: 'Likes',
      value: summary.likes,
      tone: 'received on your posts',
      icon: <Heart size={18} />,
      accent: 'bg-[#D7F0FF]',
    },
    {
      key: 'comments',
      label: 'Comments',
      value: summary.comments,
      tone: `${summary.commentsMade} written + ${summary.commentsReceived} received`,
      icon: <MessageSquare size={18} />,
      accent: 'bg-[#DCF7E7]',
    },
    {
      key: 'posts',
      label: 'Posts',
      value: summary.posts,
      tone: 'published in this period',
      icon: <FileText size={18} />,
      accent: 'bg-[#FFD8D8]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F0E6] text-[#1F1F1F]">
      <div className="mx-auto flex max-w-[1600px] gap-6 px-6 py-8">
        <Sidebar />

        <main className="flex-1 space-y-6">
          <section className="overflow-hidden border-[3px] border-black bg-[#FDF8F1] shadow-[8px_8px_0_#1F1F1F]">
            <div className="grid gap-6 border-b-[3px] border-black bg-[linear-gradient(135deg,#FEC72F_0%,#FF8C42_45%,#FFD9A8_100%)] p-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFF6E8] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
                  <BarChart3 size={14} />
                  Creator Pulse
                </div>
                <h1 className="max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
                  Weekly, monthly, and yearly post analytics in one place.
                </h1>
                <p className="max-w-2xl text-sm font-medium text-[#3F332A] sm:text-base">
                  Views and likes are counted on your posts. Comments combine what you wrote and what readers left on your posts.
                </p>
              </div>

              <div className="flex flex-col justify-between gap-4 border-[3px] border-black bg-[#FFF8EC] p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6D4E2A]">Selected Window</p>
                  <p className="mt-2 text-xl font-bold">{formatRangeLabel(selectedRange.start, selectedRange.end)}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm font-medium text-[#4B3B2A]">
                  <div className="border-2 border-black bg-[#FFFDF8] p-3">
                    <div className="text-xs uppercase tracking-[0.2em] text-[#8B6A47]">Buckets</div>
                    <div className="mt-1 text-lg font-bold">{stats?.series.length ?? 0}</div>
                  </div>
                  <div className="border-2 border-black bg-[#FFFDF8] p-3">
                    <div className="text-xs uppercase tracking-[0.2em] text-[#8B6A47]">Period</div>
                    <div className="mt-1 text-lg font-bold capitalize">{period}</div>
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
                {statCards.map((card) => (
                  <article key={card.key} className="border-[3px] border-black bg-[#FFFDF8] p-4 shadow-[5px_5px_0_#1F1F1F]">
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
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A6249]">Single D3 Chart</p>
                <h2 className="mt-2 text-2xl font-black">Activity by {period === 'year' ? 'month' : 'day'}</h2>
                <p className="mt-2 max-w-2xl text-sm font-medium text-[#5B4837]">
                  Each bar stacks views, likes, comments, and posts into a single total for that day or month.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {CHART_METRICS.map((metric) => (
                  <div key={metric.key} className="inline-flex items-center gap-2 border-2 border-black bg-[#FFFCF5] px-3 py-2 text-sm font-semibold">
                    <span className="h-3 w-3 border border-black" style={{ backgroundColor: metric.color }} />
                    {metric.label}
                  </div>
                ))}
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
                  Loading analytics...
                </div>
              )}

              {!loading && !error && !user && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  Sign in to view your analytics.
                </div>
              )}

              {!loading && !error && user && (stats?.series.length ?? 0) === 0 && (
                <div className="border-[3px] border-black bg-[#FFFDF8] p-8 text-center text-sm font-semibold text-[#5B4837]">
                  No analytics are available for this period yet.
                </div>
              )}

              {!loading && !error && (stats?.series.length ?? 0) > 0 && (
                <div className="space-y-4">
                  <div className="rounded-none border-2 border-dashed border-[#D5B995] bg-[#FFFCF5] p-4 text-sm font-medium text-[#5B4837]">
                    Comments in this chart combine <strong>{summary.commentsMade}</strong> comments written by you and{' '}
                    <strong>{summary.commentsReceived}</strong> comments received on your posts.
                  </div>
                  <div className="overflow-x-auto">
                    <div ref={chartRef} className="min-h-[380px] min-w-full" />
                  </div>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default LogStats;
