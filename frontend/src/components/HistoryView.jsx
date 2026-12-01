import React, { useEffect, useState } from 'react';
import {
  Search,
  Trash2,
  Eye,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  fetchHistory,
  fetchHistoryDetail,
  deleteHistoryRecord,
  getFileUrl,
  getReportExportUrl,
} from '../services/api';

export default function HistoryView() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modality, setModality] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await fetchHistory({
        modality: modality || undefined,
        search: search || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        page,
        page_size: pageSize,
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [modality, sortBy, page, dateFrom, dateTo]);

  const handleView = async (id) => {
    try {
      const data = await fetchHistoryDetail(id);
      setDetailModal(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteHistoryRecord(id);
      loadHistory();
    } catch (err) {
      console.error(err);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
          Unified Analysis History
        </h1>
        <p className="text-sm text-[#64748B]">
          Browse, filter, inspect, export, or delete Image, Video, and NLP Text analyses
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadHistory()}
            placeholder="Search filename, text, or result..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-[#1E293B]"
          />
        </div>

        <select
          value={modality}
          onChange={(e) => {
            setModality(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="">All Modalities</option>
          <option value="image">Image Only</option>
          <option value="video">Video Only</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="objects">Most Objects Detected</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-1/2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2 py-2 text-[11px]"
            title="From Date"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-1/2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2 py-2 text-[11px]"
            title="To Date"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        {loading ? (
          <div className="py-10 text-center text-xs text-[#64748B]">Loading records...</div>
        ) : items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[#64748B]">
                  <th className="pb-3 font-semibold">ID</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">File / Input</th>
                  <th className="pb-3 font-semibold">Result</th>
                  <th className="pb-3 font-semibold">Objects</th>
                  <th className="pb-3 font-semibold">Date & Time</th>
                  <th className="pb-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 font-mono text-[11px] text-[#64748B]">
                      {item.id.slice(0, 8)}
                    </td>
                    <td className="py-3">
                      <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#14532D]">
                        {item.modality}
                      </span>
                    </td>
                    <td className="py-3 max-w-[200px] truncate font-medium text-[#1E293B]">
                      {item.input_name}
                    </td>
                    <td className="py-3 text-[#64748B]">{item.primary_result || item.status}</td>
                    <td className="py-3 font-semibold text-[#1E293B]">{item.total_objects}</td>
                    <td className="py-3 text-[#64748B]">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleView(item.id)}
                          className="rounded-lg bg-slate-100 p-1.5 text-[#1E293B] hover:bg-[#DCFCE7] hover:text-[#14532D] cursor-pointer"
                          title="View Results"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <a
                          href={getReportExportUrl({ format: 'pdf', analysisId: item.id })}
                          className="rounded-lg bg-slate-100 p-1.5 text-[#1E293B] hover:bg-[#DCFCE7] hover:text-[#14532D]"
                          title="Download PDF Report"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          title="Delete Record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[#64748B]">
            No matching analysis records found.
          </div>
        )}

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-[#64748B]">
          <span>
            Showing {items.length} of {total} records
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-semibold text-[#1E293B]">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold uppercase text-[#14532D]">
                  {detailModal.summary.modality}
                </span>
                <h3 className="mt-1 text-base font-bold text-[#1E293B]">
                  {detailModal.summary.input_name}
                </h3>
              </div>
              <button
                onClick={() => setDetailModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailModal.summary.modality === 'image' && detailModal.summary.processed_file_url && (
              <img
                src={getFileUrl(detailModal.summary.processed_file_url)}
                alt="Annotated"
                className="mb-4 max-h-80 w-full rounded-xl border border-slate-200 object-contain"
              />
            )}

            {detailModal.summary.modality === 'video' && detailModal.summary.processed_file_url && (
              <video
                src={getFileUrl(detailModal.summary.processed_file_url)}
                controls
                className="mb-4 max-h-80 w-full rounded-xl border border-slate-200 bg-black"
              />
            )}

            <pre className="max-h-64 overflow-auto rounded-xl bg-[#F8FAFC] p-4 text-[11px] text-[#1E293B]">
              {JSON.stringify(detailModal.details, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
