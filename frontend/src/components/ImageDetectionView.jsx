import React, { useState, useRef } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Play,
  Download,
  FileSpreadsheet,
  FileJson,
  FileText,
  AlertCircle,
  CheckCircle2,
  Clock,
  Layers,
  Columns,
  Square,
  Search,
  Sparkles,
} from 'lucide-react';
import { analyzeImage, searchImageWithClip, getFileUrl, getReportExportUrl } from '../services/api';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_SIZE_MB = 20;

const getRecyclabilityBadgeClass = (status) => {
  if (!status) return 'bg-slate-100 text-slate-700';
  if (status.includes('Hazardous')) return 'bg-red-100 text-red-700 border border-red-200';
  if (status.includes('Recyclable')) return 'bg-[#DCFCE7] text-[#14532D] border border-emerald-200';
  return 'bg-amber-100 text-amber-800 border border-amber-200';
};

export default function ImageDetectionView({ defaultConfidence = 0.25 }) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [confidence] = useState(defaultConfidence);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [clipQuery, setClipQuery] = useState('find transparent plastic drink bottles');
  const [clipSearching, setClipSearching] = useState(false);
  const [clipMatches, setClipMatches] = useState(null);
  const [viewMode, setViewMode] = useState('side-by-side'); // 'side-by-side' | 'tabbed'
  const [activeImageTab, setActiveImageTab] = useState('annotated');
  const [isDragging, setIsDragging] = useState(false);

  const validateAndSelectFile = async (file) => {
    setError('');
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError('Invalid file format. Please upload a JPG, JPEG, or PNG image.');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File exceeds ${MAX_SIZE_MB} MB limit.`);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setClipMatches(null);

    // Automatically predict plastic as soon as the image is uploaded (YOLO only)
    setLoading(true);
    try {
      const data = await analyzeImage(file, confidence, 0.45, false);
      setResult(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to analyze image. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError('');
    setClipMatches(null);
    try {
      const data = await analyzeImage(selectedFile, confidence, 0.45, false);
      setResult(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to analyze image. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleClipSearch = async () => {
    if (!result?.analysis_id || clipQuery.trim().length < 2) return;
    setClipSearching(true);
    try {
      const data = await searchImageWithClip(result.analysis_id, clipQuery.trim(), 5);
      setClipMatches(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'CLIP semantic search failed.');
    } finally {
      setClipSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
          Image-Based Plastic Detection
        </h1>
        <p className="text-sm text-[#64748B]">
          Upload field photographs to detect plastic waste using the trained YOLOv8s model
        </p>
      </div>

      {/* Upload & Controls Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              validateAndSelectFile(e.dataTransfer.files[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
              isDragging
                ? 'border-[#10B981] bg-[#DCFCE7]/40'
                : 'border-slate-300 bg-[#F8FAFC] hover:border-[#14532D]'
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[#1E293B]">
              Drag and drop your image here
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Supports JPG, JPEG, PNG (Max {MAX_SIZE_MB} MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => validateAndSelectFile(e.target.files[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <ImageIcon className="h-4 w-4 text-[#14532D]" />
              Browse Images
            </button>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Re-Analyze button when an image is loaded */}
          {selectedFile && (
            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button
                onClick={handleAnalyze}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {loading ? 'Detecting...' : 'Re-Analyze Image'}
              </button>
            </div>
          )}
        </div>

        {/* Uploaded Image Preview */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-[#1E293B]">Uploaded Image Preview</h3>
          {previewUrl ? (
            <div className="space-y-2">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-56 w-full object-contain"
                />
              </div>
              <p className="truncate text-xs font-medium text-[#64748B]">
                {selectedFile?.name} ({(selectedFile?.size / 1024).toFixed(1)} KB)
              </p>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center rounded-xl border border-slate-100 bg-[#F8FAFC] text-xs text-[#64748B]">
              No image selected yet
            </div>
          )}
        </div>
      </div>

      {/* Results Section */}
      {result && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748B]">Total Objects Detected</p>
              <p className="mt-1 text-2xl font-extrabold text-[#14532D]">{result.total_objects}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748B]">Unique Categories</p>
              <p className="mt-1 text-2xl font-extrabold text-[#1E293B]">
                {Object.keys(result.category_counts).length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748B]">Avg Confidence</p>
              <p className="mt-1 text-2xl font-extrabold text-[#10B981]">
                {result.avg_confidence ? `${(result.avg_confidence * 100).toFixed(1)}%` : 'N/A'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748B]">Processing Time</p>
              <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-[#1E293B]">
                <Clock className="h-5 w-5 text-[#64748B]" />
                {result.processing_time_ms.toFixed(0)} ms
              </p>
            </div>
          </div>

          {/* Visual Comparison & Export Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
                <h2 className="text-base font-bold text-[#1E293B]">Detection Comparison</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setViewMode('side-by-side')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'side-by-side'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-slate-100 text-[#64748B]'
                  }`}
                >
                  <Columns className="h-3.5 w-3.5" />
                  Side-by-Side
                </button>
                <button
                  onClick={() => setViewMode('tabbed')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'tabbed'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-slate-100 text-[#64748B]'
                  }`}
                >
                  <Square className="h-3.5 w-3.5" />
                  Tabbed
                </button>
              </div>
            </div>

            {viewMode === 'side-by-side' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#64748B]">Original Image</p>
                  <img
                    src={getFileUrl(result.original_image_url)}
                    alt="Original"
                    className="max-h-96 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
                  />
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#14532D]">
                    Annotated Detection Output
                  </p>
                  <img
                    src={getFileUrl(result.annotated_image_url)}
                    alt="Annotated"
                    className="max-h-96 w-full rounded-xl border border-emerald-200 bg-slate-50 object-contain"
                  />
                </div>
                {result.heatmap_image_url && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-amber-700">
                      Detection-Confidence Heatmap
                    </p>
                    <img
                      src={getFileUrl(result.heatmap_image_url)}
                      alt="Heatmap"
                      className="max-h-96 w-full rounded-xl border border-amber-200 bg-slate-50 object-contain"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="mb-3 flex gap-2">
                  <button
                    onClick={() => setActiveImageTab('annotated')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      activeImageTab === 'annotated'
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'bg-slate-100 text-[#64748B]'
                    }`}
                  >
                    Annotated Image
                  </button>
                  {result.heatmap_image_url && (
                    <button
                      onClick={() => setActiveImageTab('heatmap')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        activeImageTab === 'heatmap'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-[#64748B]'
                      }`}
                    >
                      Confidence Heatmap
                    </button>
                  )}
                  <button
                    onClick={() => setActiveImageTab('original')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      activeImageTab === 'original'
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'bg-slate-100 text-[#64748B]'
                    }`}
                  >
                    Original Image
                  </button>
                </div>
                <img
                  src={getFileUrl(
                    activeImageTab === 'annotated'
                      ? result.annotated_image_url
                      : activeImageTab === 'heatmap'
                      ? result.heatmap_image_url
                      : result.original_image_url
                  )}
                  alt="Result"
                  className="max-h-[460px] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
                />
              </div>
            )}

            {/* Download & Export Actions */}
            <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <a
                href={getFileUrl(result.annotated_image_url)}
                download={`annotated_${result.filename}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Annotated Image
              </a>
              {result.heatmap_image_url && (
                <a
                  href={getFileUrl(result.heatmap_image_url)}
                  download={`heatmap_${result.filename}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Heatmap
                </a>
              )}
              <a
                href={getReportExportUrl({ format: 'csv', analysisId: result.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#10B981]" />
                Export CSV
              </a>
              <a
                href={getReportExportUrl({ format: 'json', analysisId: result.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileJson className="h-3.5 w-3.5 text-sky-600" />
                Export JSON
              </a>
              <a
                href={getReportExportUrl({ format: 'pdf', analysisId: result.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5 text-red-600" />
                Generate Report (PDF)
              </a>
            </div>
          </div>

          {/* Detected Objects Table (YOLO + Waste Stream Classification) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
                <Layers className="h-4 w-4 text-[#14532D]" />
                Detected Plastic Objects ({result.detections.length})
              </h3>
              {Object.keys(result.recyclability_summary || {}).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(result.recyclability_summary).map(([stream, count]) => (
                    <span
                      key={stream}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${getRecyclabilityBadgeClass(stream)}`}
                    >
                      {stream}: {count}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {result.detections.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[#64748B]">
                      <th className="pb-2.5 font-semibold">#</th>
                      <th className="pb-2.5 font-semibold">Category</th>
                      <th className="pb-2.5 font-semibold">Waste Stream</th>
                      <th className="pb-2.5 font-semibold">Confidence</th>
                      <th className="pb-2.5 font-semibold">Bounding Box (x1, y1, x2, y2)</th>
                      <th className="pb-2.5 font-semibold">Dimensions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.detections.map((det) => (
                      <tr key={det.detection_id} className="hover:bg-slate-50">
                        <td className="py-2.5 font-semibold text-[#64748B]">#{det.detection_id}</td>
                        <td className="py-2.5">
                          <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-semibold text-[#14532D]">
                            {det.class_name}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <span className={`rounded-md px-2 py-0.5 font-semibold ${getRecyclabilityBadgeClass(det.recyclability_status)}`}>
                            {det.recyclability_status || '-'}
                          </span>
                        </td>
                        <td className="py-2.5 font-semibold text-[#10B981]">
                          {(det.confidence * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 font-mono text-[11px] text-[#64748B]">
                          ({det.box.x1}, {det.box.y1}, {det.box.x2}, {det.box.y2})
                        </td>
                        <td className="py-2.5 text-[#64748B]">
                          {Math.round(det.box.width)} × {Math.round(det.box.height)} px
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-4 text-xs text-[#64748B]">
                No plastic objects detected in this image.
              </p>
            )}
          </div>

          {/* OpenAI CLIP Natural Language Query Search on Detected Crops */}
          {result.detections.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2 text-[#14532D]">
                <Sparkles className="h-5 w-5 text-[#10B981]" />
                <h3 className="text-sm font-bold">
                  Natural Language Object Search (OpenAI CLIP Vision-Language Fusion)
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Query detected plastic crops inside this image using natural language (e.g., “find
                transparent plastic drink bottles” or “single-use wrapper”).
              </p>

              <div className="mt-3 flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={clipQuery}
                    onChange={(e) => setClipQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleClipSearch()}
                    placeholder="Enter natural language query..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-[#1E293B]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleClipSearch}
                  disabled={clipSearching || clipQuery.trim().length < 2}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  {clipSearching ? 'Searching...' : 'Search Crops'}
                </button>
              </div>

              {clipMatches && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold text-[#64748B]">
                    Top Semantic Matches for “{clipMatches.query}” ({clipMatches.total_objects_scanned}{' '}
                    crops scanned):
                  </p>
                  {clipMatches.matches.map((m) => (
                    <div
                      key={m.detection_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F8FAFC] px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-md bg-[#14532D] px-2 py-0.5 text-[11px] font-bold text-white">
                          Rank #{m.rank}
                        </span>
                        <span className="font-semibold text-[#1E293B]">
                          Object #{m.detection_id}: {m.class_name}
                        </span>
                      </div>
                      <span className="font-bold text-[#10B981]">
                        CLIP Similarity: {(m.similarity_score * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
