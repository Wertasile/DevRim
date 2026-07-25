export type Period = 'week' | 'month' | 'year';

export const PERIOD_OPTIONS: Array<{ key: Period; label: string; subtitle: string }> = [
  { key: 'week', label: 'Weekly', subtitle: 'Day by day' },
  { key: 'month', label: 'Monthly', subtitle: 'Daily rollup' },
  { key: 'year', label: 'Yearly', subtitle: 'Month by month' },
];

export const startOfLocalDay = (date: Date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

export const getRange = (period: Period, anchor: Date) => {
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

export const formatDateParam = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatRangeLabel = (start: Date, end: Date) => {
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${start.toLocaleDateString(undefined, options)} - ${end.toLocaleDateString(undefined, options)}`;
};

export const isSameRange = (first: { start: Date; end: Date }, second: { start: Date; end: Date }) =>
  formatDateParam(first.start) === formatDateParam(second.start) &&
  formatDateParam(first.end) === formatDateParam(second.end);

export const shiftAnchor = (period: Period, rangeStart: Date, direction: 'previous' | 'next') => {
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
