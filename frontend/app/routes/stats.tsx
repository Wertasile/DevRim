import React, { useEffect, useMemo, useState } from 'react';
import { useUser } from '~/context/userContext';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Sidebar from '~/components/Sidebar';
import { Skeleton } from '~/components/SkeletonLoader';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const API_URL = import.meta.env.VITE_API_URL;

const Stats = () => {
  const { user } = useUser();
  const [periodType, setPeriodType] = useState<'weekly' | 'monthly'>('monthly');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const [overview, setOverview] = useState<any>(null);
  const [viewsData, setViewsData] = useState<any[]>([]);
  const [engagementData, setEngagementData] = useState<any[]>([]);

  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [isLoadingChart, setIsLoadingChart] = useState(true);

  const getPeriodRange = (type: 'weekly' | 'monthly', anchor: Date) => {
    const ref = new Date(anchor);
    if (type === 'weekly') {
      const day = ref.getDay();
      const diffToMonday = (day + 6) % 7;
      const start = new Date(ref);
      start.setDate(ref.getDate() - diffToMonday);
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);

      return { start, end };
    }

    const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  };

  const formatPeriodLabel = (type: 'weekly' | 'monthly', start: Date, end: Date) => {
    if (type === 'weekly') {
      return `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`;
    }
    return `${start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
  };

  const fetchOverview = async (start: Date, end: Date) => {
    setIsLoadingOverview(true);
    try {
      const response = await fetch(
        `${API_URL}/stats/overview?period=${periodType}&rangeStart=${start.toISOString()}&rangeEnd=${end.toISOString()}`,
        { method: 'get', credentials: 'include' }
      );
      if (response.ok) {
        setOverview(await response.json());
      }
    } catch (error) {
      console.error('Failed to fetch overview:', error);
    } finally {
      setIsLoadingOverview(false);
    }
  };

  const fetchViewsData = async (start: Date, end: Date) => {
    setIsLoadingChart(true);
    try {
      const response = await fetch(
        `${API_URL}/stats/views?period=daily&rangeStart=${start.toISOString()}&rangeEnd=${end.toISOString()}`,
        { method: 'get', credentials: 'include' }
      );
      if (response.ok) {
        setViewsData((await response.json()).data || []);
      }
    } catch (error) {
      console.error('Failed to fetch views data:', error);
    } finally {
      setIsLoadingChart(false);
    }
  };

  const fetchEngagementData = async (start: Date, end: Date) => {
    setIsLoadingChart(true);
    try {
      const response = await fetch(
        `${API_URL}/stats/engagement?period=daily&rangeStart=${start.toISOString()}&rangeEnd=${end.toISOString()}`,
        { method: 'get', credentials: 'include' }
      );
      if (response.ok) {
        setEngagementData((await response.json()).data || []);
      }
    } catch (error) {
      console.error('Failed to fetch engagement data:', error);
    } finally {
      setIsLoadingChart(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const { start, end } = getPeriodRange(periodType, anchorDate);
    fetchOverview(start, end);
    fetchViewsData(start, end);
    fetchEngagementData(start, end);
  }, [user, periodType, anchorDate]);

  const chartData = useMemo(() => {
    const bucket: Record<string, { date: string; reads: number; likes: number }> = {};

    viewsData.forEach((entry) => {
      const key = entry.date;
      bucket[key] = { date: key, reads: entry.views || 0, likes: bucket[key]?.likes || 0 };
    });

    engagementData.forEach((entry) => {
      const key = entry.date;
      bucket[key] = {
        date: key,
        reads: bucket[key]?.reads || 0,
        likes: entry.likes || 0,
      };
    });

    const { start, end } = getPeriodRange(periodType, anchorDate);
    const timeline: Array<{ date: string; reads: number; likes: number }> = [];
    const cursor = new Date(start);

    while (cursor <= end) {
      const dateKey = cursor.toISOString().split('T')[0];
      timeline.push(bucket[dateKey] || { date: dateKey, reads: 0, likes: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    return timeline;
  }, [viewsData, engagementData, periodType, anchorDate]);

  const StatCard = ({ icon, label, value }: { icon: string; label: string; value: number }) => (
    <div className='border border-black rounded-lg p-4 text-center'>
      <div className='text-2xl mb-2'>{icon}</div>
      <div className='text-3xl font-bold'>{value}</div>
      <div className='text-sm text-black/70'>{label}</div>
    </div>
  );

  const PeriodControls = () => {
    const { start, end } = getPeriodRange(periodType, anchorDate);
    const isNextDisabled = end >= new Date();

    const shiftPeriod = (delta: number) => {
      setAnchorDate((prev) => {
        const next = new Date(prev);
        if (periodType === 'weekly') {
          next.setDate(next.getDate() + 7 * delta);
        } else {
          next.setMonth(next.getMonth() + delta);
        }
        return next;
      });
    };

    return (
      <div className='flex items-center gap-3'>
        <button
          onClick={() => shiftPeriod(-1)}
          className='px-3 py-2 bg-black text-white rounded-lg'
          aria-label='Previous period'
        >
          <ChevronLeft size={16} />
        </button>

        <span className='font-semibold text-sm'>{formatPeriodLabel(periodType, start, end)}</span>

        <button
          onClick={() => shiftPeriod(1)}
          className='px-3 py-2 bg-black text-white rounded-lg disabled:opacity-50'
          disabled={isNextDisabled}
          aria-label='Next period'
        >
          <ChevronRight size={16} />
        </button>

        <select
          value={periodType}
          onChange={(event) => {
            setPeriodType(event.target.value as 'weekly' | 'monthly');
            setAnchorDate(new Date());
          }}
          className='ml-3 border border-black rounded-lg px-2 py-1'
          aria-label='Period type'
        >
          <option value='weekly'>Weekly</option>
          <option value='monthly'>Monthly</option>
        </select>
      </div>
    );
  };

  return (
    <div className='min-h-screen bg-white'>
      <div className='flex gap-6 p-8'>
        <Sidebar />
        <div className='flex-1 space-y-6'>
          <div className='flex items-center justify-between'>
            <h1 className='text-4xl font-bold'>YOUR STATS</h1>
            <PeriodControls />
          </div>

          <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
            <StatCard icon='���️' label='Views' value={overview?.totalViews ?? 0} />
            <StatCard icon='❤️' label='Likes' value={overview?.totalLikes ?? 0} />
            <StatCard icon='���' label='Comments' value={overview?.totalComments ?? 0} />
            <StatCard icon='���' label='Posts' value={overview?.totalPosts ?? 0} />
          </div>

          <div className='border border-black rounded-lg p-6'>
            <h2 className='text-2xl font-bold mb-4'>Reads & Likes</h2>
            {(isLoadingOverview || isLoadingChart) ? (
              <Skeleton width='100%' height={250} />
            ) : chartData.length > 0 ? (
              <ResponsiveContainer width='100%' height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray='3 3' />
                  <XAxis dataKey='date' angle={-45} textAnchor='end' tick={{ fontSize: 10 }} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey='reads' name='Reads' fill='#4DD499' />
                  <Bar dataKey='likes' name='Likes' fill='#E95444' />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className='h-[250px] flex items-center justify-center text-black/50'>No data available</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Stats;
