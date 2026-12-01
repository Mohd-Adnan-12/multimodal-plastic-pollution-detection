import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileJson,
  FileText,
  RefreshCw,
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
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { fetchDashboardStats, getReportExportUrl } from '../services/api';

const COLORS = ['#14532D', '#10B981', '#0EA5E9', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function AnalyticsView() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportModality, setReportModality] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading || !stats) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[#64748B]">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-[#14532D]" />
        Loading analytics...
      </div>
    );
  }

  const topCategories = [...(stats.category_distribution || [])]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
            Analytics & Multimodal Reports
          </h1>
          <p className="text-sm text-[#64748B]">
            Interactive statistical insights and downloadable CSV, JSON, and PDF reports
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Report Generator Card */}
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14532D]">
              <BarChart3 className="h-5 w-5 text-[#10B981]" />
              Generate Multimodal Analysis Report
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Export actual stored results across Image, Video, Text, or Combined Multimodal records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={reportModality}
              onChange={(e) => setReportModality(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#1E293B]"
            >
              <option value="">Combined Report (Image & Video)</option>
              <option value="image">Image Analysis Only</option>
              <option value="video">Video Analysis Only</option>
            </select>

            <a
              href={getReportExportUrl({ format: 'csv', modality: reportModality || null })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#10B981]" />
              CSV
            </a>
            <a
              href={getReportExportUrl({ format: 'json', modality: reportModality || null })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
            >
              <FileJson className="h-3.5 w-3.5 text-sky-600" />
              JSON
            </a>
            <a
              href={getReportExportUrl({ format: 'pdf', modality: reportModality || null })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              <FileText className="h-3.5 w-3.5" />
              Download PDF
            </a>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 text-sm font-bold text-[#1E293B]">
            Most Frequently Identified Plastic Categories
          </h3>
          {topCategories.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCategories} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="category" type="category" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10B981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
              No detections recorded yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 text-sm font-bold text-[#1E293B]">
            Detection Frequency Over Time
          </h3>
          {stats.activity_over_time.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.activity_over_time}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="detections"
                    stroke="#14532D"
                    fill="#DCFCE7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
              No timeline data yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <h3 className="mb-4 text-sm font-bold text-[#1E293B]">
            Image vs Video Detection Statistics
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(stats.modality_comparison || []).filter((m) => m.modality !== 'Text (NLP)')}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="modality" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="analyses" name="Analyses" fill="#14532D" radius={[6, 6, 0, 0]} />
                <Bar dataKey="objects_detected" name="Detections" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
