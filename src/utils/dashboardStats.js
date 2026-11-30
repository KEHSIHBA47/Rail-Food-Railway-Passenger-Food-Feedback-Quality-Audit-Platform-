// Aggregates real complaint rows (from Supabase) into dashboard statistics.
import { format, parseISO, startOfDay, eachDayOfInterval, subDays } from 'date-fns';
import { categoryLabel, HYGIENE_CATEGORIES, OPEN_STATUSES } from './constants.js';

export function buildDashboardStats(rows, { dateFrom, dateTo } = {}) {
  const count = (fn) => rows.filter(fn).length;

  const totals = {
    total: rows.length,
    new: count((r) => r.status === 'submitted'),
    pending: count((r) => OPEN_STATUSES.includes(r.status)),
    investigating: count((r) => r.status === 'investigation_in_progress'),
    resolved: count((r) => r.status === 'resolved' || r.status === 'closed'),
    rejected: count((r) => r.status === 'rejected'),
    avgRating: rows.length ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10 : 0,
  };

  const groupBy = (keyFn) => {
    const m = new Map();
    rows.forEach((r) => {
      const k = keyFn(r) || 'Unknown';
      m.set(k, (m.get(k) || 0) + 1);
    });
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  };

  const byCategory = groupBy((r) => categoryLabel(r.category));
  const byVendor = groupBy((r) => r.food_packages?.vendor_name).slice(0, 8);

  // Trend: one point per day between the chosen dates (default: last 30 days).
  const end = dateTo ? parseISO(dateTo) : new Date();
  const start = dateFrom ? parseISO(dateFrom) : subDays(end, 29);
  let days = [];
  try {
    days = eachDayOfInterval({ start: startOfDay(start), end: startOfDay(end) }).slice(-90);
  } catch {
    days = [];
  }
  const perDay = new Map();
  rows.forEach((r) => {
    const k = format(parseISO(r.created_at), 'yyyy-MM-dd');
    perDay.set(k, (perDay.get(k) || 0) + 1);
  });
  const trend = days.map((d) => {
    const k = format(d, 'yyyy-MM-dd');
    return { date: format(d, 'dd MMM'), complaints: perDay.get(k) || 0 };
  });

  const highPriorityHygiene = rows
    .filter((r) => HYGIENE_CATEGORIES.includes(r.category) && ['high', 'critical'].includes(r.priority) && OPEN_STATUSES.includes(r.status))
    .slice(0, 6);

  const recent = rows.slice(0, 6);

  return { totals, byCategory, byVendor, trend, highPriorityHygiene, recent };
}
