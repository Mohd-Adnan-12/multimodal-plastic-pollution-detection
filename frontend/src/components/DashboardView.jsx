import React, { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Video,
  FileText,
  Box,
  Film,
  Award,
  RefreshCw,
  ArrowUpRight,
  Leaf,
  AlertCircle,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { fetchDashboardStats } from '../services/api';

const PIE_COLORS = ['#14532D', '#10B981', '#0EA5E9', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export default function DashboardView({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-[#64748B]">
          <RefreshCw className="h-5 w-5 animate-spin text-[#14532D]" />
          Loading real-time dashboard analytics...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          {error}
        </div>
        <button
          onClick={loadStats}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const summaryCards = [
    {
      label: 'Total Images Analyzed',
      value: stats.total_images_analyzed,
      icon: ImageIcon,
      tab: 'image',
      accent: 'bg-[#DCFCE7] text-[#14532D]',
    },
    {
      label: 'Total Videos Analyzed',
      value: stats.total_videos_analyzed,
      icon: Video,
      tab: 'video',
      accent: 'bg-emerald-100 text-emerald-800',
    },
    {
      label: 'Plastic Objects Detected',
      value: stats.total_plastic_objects_detected,
      icon: Box,
      tab: 'categories',
      accent: 'bg-amber-100 text-amber-800',
    },
    {
      label: 'Video Frames Processed',
      value: stats.total_video_frames_processed,
      icon: Film,
      tab: 'video',
      accent: 'bg-purple-100 text-purple-800',
    },
  ];

  const evalMetrics = stats.model_evaluation || {};
  const topCategory =
    stats.category_distribution && stats.category_distribution.length > 0
      ? [...stats.category_distribution].sort((a, b) => b.count - a.count)[0]
      : null;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
            Environmental Monitoring Dashboard
          </h1>
          <p className="text-sm text-[#64748B]">
            Live aggregated insights across Image, Video, and NLP plastic pollution analyses
          </p>
        </div>
        <button
          onClick={loadStats}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] shadow-2xs hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Data
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => onNavigate(card.tab)}
              className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition hover:border-[#10B981] hover:shadow-md cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-[#14532D]" />
              </div>
              <p className="mt-4 text-2xl font-extrabold text-[#1E293B]">{card.value}</p>
              <p className="mt-1 text-xs font-medium text-[#64748B]">{card.label}</p>
            </button>
          );
        })}
      </div>

      {/* Verified Model Evaluation & Environmental Insights Banner */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-[#14532D] p-5 text-white lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-300" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-200">
                Verified Model Evaluation ({evalMetrics.architecture || 'YOLOv8s'})
              </h2>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">
              Test Set: {evalMetrics.test_images_evaluated || 276} Images
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-2xl font-extrabold">
                {evalMetrics.map50 ? `${(evalMetrics.map50 * 100).toFixed(1)}%` : 'N/A'}
              </p>
              <p className="text-xs text-emerald-200">mAP@50</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold">
                {evalMetrics.precision ? `${(evalMetrics.precision * 100).toFixed(1)}%` : 'N/A'}
              </p>
              <p className="text-xs text-emerald-200">Precision</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold">
                {evalMetrics.recall ? `${(evalMetrics.recall * 100).toFixed(1)}%` : 'N/A'}
              </p>
              <p className="text-xs text-emerald-200">Recall</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold">
                {evalMetrics.f1_score ? `${(evalMetrics.f1_score * 100).toFixed(1)}%` : 'N/A'}
              </p>
              <p className="text-xs text-emerald-200">F1-Score</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-[#14532D]">
            <Leaf className="h-5 w-5 text-[#10B981]" />
            <h2 className="text-sm font-bold">Environmental Insight</h2>
          </div>
          {topCategory ? (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-[#64748B]">Most frequently detected plastic category:</p>
              <p className="text-lg font-bold text-[#14532D]">{topCategory.category}</p>
              <p className="text-xs text-[#64748B]">
                Observed <span className="font-semibold text-[#1E293B]">{topCategory.count}</span>{' '}
                times across completed image and video analyses.
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-[#64748B]">
                No visual detections recorded yet. Run an Image or Video analysis to populate live
                environmental insights.
              </p>
              <button
                onClick={() => onNavigate('image')}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#DCFCE7] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-emerald-200 cursor-pointer"
              >
                Analyze First Image
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Plastic Category Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 text-sm font-bold text-[#1E293B]">Plastic Category Distribution</h3>
          {stats.category_distribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.category_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#14532D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
              No plastic detections recorded yet.
            </div>
          )}
        </div>

        {/* Image vs Video Comparison */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 text-sm font-bold text-[#1E293B]">
            Modality Analysis Comparison (Image vs Video)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(stats.modality_comparison || []).filter((m) => m.modality !== 'Text (NLP)')}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="modality" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="analyses" name="Total Analyses" fill="#14532D" radius={[6, 6, 0, 0]} />
                <Bar dataKey="objects_detected" name="Objects Detected" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detection Activity Over Time */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="mb-4 text-sm font-bold text-[#1E293B]">Detection Activity Over Time</h3>
        {stats.activity_over_time.length > 0 ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.activity_over_time}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="detections" name="Objects Detected" stroke="#14532D" strokeWidth={2.5} />
                <Line type="monotone" dataKey="image" name="Images" stroke="#10B981" strokeWidth={2} />
                <Line type="monotone" dataKey="video" name="Videos" stroke="#0EA5E9" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
            Activity timeline will appear after your first analysis.
          </div>
        )}
      </div>

      {/* Recent Analysis Activities */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1E293B]">Recent Analysis Activities</h3>
          <button
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
          >
            View All History
          </button>
        </div>

        {stats.recent_activities.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[#64748B]">
                  <th className="pb-2.5 font-semibold">Modality</th>
                  <th className="pb-2.5 font-semibold">Input</th>
                  <th className="pb-2.5 font-semibold">Result</th>
                  <th className="pb-2.5 font-semibold">Objects</th>
                  <th className="pb-2.5 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent_activities.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#14532D]">
                        {item.modality}
                      </span>
                    </td>
                    <td className="py-2.5 max-w-[220px] truncate font-medium text-[#1E293B]">
                      {item.input_name}
                    </td>
                    <td className="py-2.5 text-[#64748B]">{item.primary_result || '-'}</td>
                    <td className="py-2.5 font-semibold text-[#1E293B]">{item.total_objects}</td>
                    <td className="py-2.5 text-[#64748B]">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-[#64748B]">
            No analyses recorded yet. Start by analyzing an image, video, or text observation.
          </p>
        )}
      </div>
    </div>
  );
}
