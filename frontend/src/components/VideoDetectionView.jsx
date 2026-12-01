import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Video,
  Play,
  Square,
  Download,
  FileSpreadsheet,
  FileJson,
  FileText,
  AlertCircle,
  CheckCircle2,
  Film,
  X,
  FolderArchive,
  Crosshair,
} from 'lucide-react';
import {
  uploadVideoForAnalysis,
  fetchVideoStatus,
  cancelVideoProcessing,
  getFileUrl,
  getReportExportUrl,
} from '../services/api';

const ALLOWED_EXTENSIONS = ['.mp4', '.avi', '.mov'];
const MAX_VIDEO_MB = 250;

const getRecyclabilityBadgeClass = (status) => {
  if (!status) return 'bg-slate-100 text-slate-700';
  if (status.includes('Hazardous')) return 'bg-red-100 text-red-700 border border-red-200';
  if (status.includes('Recyclable')) return 'bg-[#DCFCE7] text-[#14532D] border border-emerald-200';
  return 'bg-amber-100 text-amber-800 border border-amber-200';
};

export default function VideoDetectionView({
  defaultConfidence = 0.25,
  defaultIntervalMode = 'frames',
  defaultIntervalValue = 5,
  defaultTracking = true,
}) {
  const fileInputRef = useRef(null);
  const pollRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [localMeta, setLocalMeta] = useState(null);
  const intervalMode = defaultIntervalMode;
  const intervalValue = defaultIntervalValue;
  const confidence = defaultConfidence;
  const enableTracking = defaultTracking;

  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [taskStatus, setTaskStatus] = useState(null);
  const [error, setError] = useState('');
  const [selectedFrame, setSelectedFrame] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const startVideoProcessing = async (fileToProcess) => {
    if (!fileToProcess) return;
    setError('');
    setUploading(true);
    setUploadPct(0);
    setTaskStatus(null);

    try {
      const initial = await uploadVideoForAnalysis(
        fileToProcess,
        {
          intervalMode,
          intervalValue: Number(intervalValue),
          confidenceThreshold: confidence,
          enableTracking,
        },
        (evt) => {
          if (evt.total) {
            setUploadPct(Math.round((evt.loaded / evt.total) * 100));
          }
        }
      );
      setUploading(false);
      setTaskStatus(initial);
      startPolling(initial.analysis_id);
    } catch (err) {
      setUploading(false);
      setError(err?.response?.data?.detail || 'Video upload failed.');
    }
  };

  const validateAndSelectVideo = (file) => {
    setError('');
    if (!file) return;

    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Invalid video format. Please upload MP4, AVI, or MOV.');
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setError(`Video exceeds ${MAX_VIDEO_MB} MB limit.`);
      return;
    }

    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    setTaskStatus(null);
    setLocalMeta({
      name: file.name,
      sizeMB: (file.size / (1024 * 1024)).toFixed(2),
      duration: null,
      resolution: null,
    });

    // Automatically start video processing with the fixed preset pipeline
    startVideoProcessing(file);
  };

  const handleLoadedMetadata = (e) => {
    const vid = e.target;
    setLocalMeta((prev) => ({
      ...prev,
      duration: vid.duration ? `${vid.duration.toFixed(1)}s` : 'Unknown',
      resolution: vid.videoWidth && vid.videoHeight ? `${vid.videoWidth} × ${vid.videoHeight}` : 'Unknown',
    }));
  };

  const startPolling = (analysisId) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const statusData = await fetchVideoStatus(analysisId);
        setTaskStatus(statusData);
        if (['completed', 'failed', 'cancelled'].includes(statusData.status)) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 1200);
  };

  const handleProcessVideo = async () => {
    await startVideoProcessing(selectedFile);
  };

  const handleCancel = async () => {
    if (!taskStatus?.analysis_id) return;
    try {
      await cancelVideoProcessing(taskStatus.analysis_id);
    } catch (err) {
      console.error(err);
    }
  };

  const isProcessing = uploading || taskStatus?.status === 'processing';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
          Video-Based Plastic Detection & Tracking
        </h1>
        <p className="text-sm text-[#64748B]">
          Extract video frames, detect plastic debris, track unique objects with ByteTrack, and
          generate annotated video reports
        </p>
      </div>

      {/* Upload & Configuration Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              validateAndSelectVideo(e.dataTransfer.files[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center transition ${
              isDragging
                ? 'border-[#10B981] bg-[#DCFCE7]/40'
                : 'border-slate-300 bg-[#F8FAFC] hover:border-[#14532D]'
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[#1E293B]">Drag and drop video file here</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Supports MP4, AVI, MOV (Max {MAX_VIDEO_MB} MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.avi,.mov"
              className="hidden"
              onChange={(e) => validateAndSelectVideo(e.target.files[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <Video className="h-4 w-4 text-[#14532D]" />
              Browse Video
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {selectedFile && (
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              {taskStatus?.status === 'processing' && (
                <button
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
              {!isProcessing && (
                <button
                  onClick={handleProcessVideo}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#166534] cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  Re-Analyze Video
                </button>
              )}
            </div>
          )}
        </div>

        {/* Video Preview & Metadata */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-[#1E293B]">Video Preview & Metadata</h3>
          {previewUrl ? (
            <div className="space-y-3">
              <video
                src={previewUrl}
                controls
                onLoadedMetadata={handleLoadedMetadata}
                className="h-52 w-full rounded-xl border border-slate-200 bg-black object-contain"
              />
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                <div>
                  <span className="text-[#64748B]">File:</span>{' '}
                  <span className="font-semibold text-[#1E293B] break-all">
                    {taskStatus?.video_metadata?.filename || localMeta?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">Size:</span>{' '}
                  <span className="font-semibold text-[#1E293B]">{localMeta?.sizeMB} MB</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Duration:</span>{' '}
                  <span className="font-semibold text-[#1E293B]">
                    {taskStatus?.video_metadata
                      ? `${taskStatus.video_metadata.duration_seconds}s`
                      : localMeta?.duration || '...'}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">Resolution / FPS:</span>{' '}
                  <span className="font-semibold text-[#1E293B]">
                    {taskStatus?.video_metadata
                      ? `${taskStatus.video_metadata.width}×${taskStatus.video_metadata.height} @ ${taskStatus.video_metadata.fps}fps`
                      : localMeta?.resolution || '...'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-slate-100 bg-[#F8FAFC] text-xs text-[#64748B]">
              Upload a video to preview and inspect metadata
            </div>
          )}
        </div>
      </div>

      {/* Live Progress Bar */}
      {(uploading || (taskStatus && taskStatus.status === 'processing')) && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#14532D]">
              {uploading
                ? `Uploading video to backend... (${uploadPct}%)`
                : `[${taskStatus.stage.replace('_', ' ').toUpperCase()}] ${taskStatus.message}`}
            </span>
            <span className="text-[#10B981]">
              {uploading ? `${uploadPct}%` : `${taskStatus.progress_percent}%`}
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-300"
              style={{ width: `${uploading ? uploadPct : taskStatus.progress_percent}%` }}
            />
          </div>
          {taskStatus?.frames_extracted > 0 && (
            <p className="mt-2 text-[11px] text-[#64748B]">
              Frames Extracted: {taskStatus.frames_extracted} | Frames Processed:{' '}
              {taskStatus.frames_processed} | Detections So Far: {taskStatus.total_frame_detections}
            </p>
          )}
        </div>
      )}

      {taskStatus?.status === 'failed' && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {taskStatus.message}
        </div>
      )}

      {/* Completed Video Results */}
      {taskStatus?.status === 'completed' && (
        <div className="space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-[#64748B]">Extracted Frames</p>
              <p className="mt-1 text-xl font-extrabold text-[#1E293B]">
                {taskStatus.frames_extracted}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-[#64748B]">Processed Frames</p>
              <p className="mt-1 text-xl font-extrabold text-[#14532D]">
                {taskStatus.frames_processed}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-[#64748B]">Frame Detections</p>
              <p className="mt-1 text-xl font-extrabold text-[#1E293B]">
                {taskStatus.total_frame_detections}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-[#DCFCE7]/50 p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#14532D]">Unique Tracked Objects</p>
              <p className="mt-1 flex items-center gap-1.5 text-xl font-extrabold text-[#14532D]">
                <Crosshair className="h-4 w-4" />
                {taskStatus.tracking_enabled ? taskStatus.unique_tracked_objects : 'Off'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-[#64748B]">Avg Confidence</p>
              <p className="mt-1 text-xl font-extrabold text-[#10B981]">
                {taskStatus.avg_confidence
                  ? `${(taskStatus.avg_confidence * 100).toFixed(1)}%`
                  : 'N/A'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-[#64748B]">Processing Time</p>
              <p className="mt-1 text-xl font-extrabold text-[#1E293B]">
                {(taskStatus.processing_time_ms / 1000).toFixed(1)}s
              </p>
            </div>
          </div>

          {/* Side-by-Side Original vs Processed Video */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="mb-4 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
              <h2 className="text-base font-bold text-[#1E293B]">
                Original vs. Annotated Processed Video
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#64748B]">Original Uploaded Video</p>
                <video
                  src={getFileUrl(taskStatus.original_video_url)}
                  controls
                  className="max-h-80 w-full rounded-xl border border-slate-200 bg-black"
                />
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-[#14532D]">
                  Processed Video (Bounding Boxes & Track IDs)
                </p>
                <video
                  src={getFileUrl(taskStatus.processed_video_url)}
                  controls
                  className="max-h-80 w-full rounded-xl border border-emerald-200 bg-black"
                />
              </div>
            </div>

            {/* Category & Recyclability Breakdown Badges */}
            {Object.keys(taskStatus.category_counts || {}).length > 0 && (
              <div className="mt-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">Detected Categories:</span>
                  {Object.entries(taskStatus.category_counts).map(([cat, count]) => (
                    <span
                      key={cat}
                      className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#14532D]"
                    >
                      {cat}: {count}
                    </span>
                  ))}
                </div>

                {Object.keys(taskStatus.recyclability_summary || {}).length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#64748B]">Waste Stream:</span>
                    {Object.entries(taskStatus.recyclability_summary).map(([stream, count]) => (
                      <span
                        key={stream}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${getRecyclabilityBadgeClass(stream)}`}
                      >
                        {stream}: {count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Download & Export Actions */}
            <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <a
                href={getFileUrl(taskStatus.processed_video_url)}
                download={`annotated_${taskStatus.video_metadata?.filename || 'video.mp4'}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Processed Video
              </a>
              <a
                href={`/api/v1/videos/${taskStatus.analysis_id}/frames/download`}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FolderArchive className="h-3.5 w-3.5 text-[#14532D]" />
                Download Extracted Frames (.zip)
              </a>
              <a
                href={getReportExportUrl({ format: 'csv', analysisId: taskStatus.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#10B981]" />
                Export CSV
              </a>
              <a
                href={getReportExportUrl({ format: 'json', analysisId: taskStatus.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileJson className="h-3.5 w-3.5 text-sky-600" />
                Export JSON
              </a>
              <a
                href={getReportExportUrl({ format: 'pdf', analysisId: taskStatus.analysis_id })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5 text-red-600" />
                Video Report (PDF)
              </a>
            </div>
          </div>

          {/* Frame-by-Frame Analysis Gallery */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#1E293B]">
                <Film className="h-5 w-5 text-[#14532D]" />
                Frame-by-Frame Analysis Gallery ({taskStatus.frames.length} Frames)
              </h3>
              <span className="text-xs text-[#64748B]">Click any frame card for detailed inspection</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {taskStatus.frames.map((frame) => (
                <button
                  key={frame.extracted_index}
                  onClick={() => setSelectedFrame(frame)}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] text-left transition hover:border-[#10B981] hover:shadow-md cursor-pointer"
                >
                  <div className="relative h-36 w-full overflow-hidden bg-slate-900">
                    <img
                      src={getFileUrl(frame.annotated_frame_url)}
                      alt={`Frame ${frame.extracted_index}`}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute top-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                      Frame #{frame.extracted_index}
                    </span>
                    <span className="absolute top-2 right-2 rounded-md bg-[#14532D]/90 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {frame.timestamp_formatted}
                    </span>
                  </div>
                  <div className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1E293B]">
                        {frame.detections_count} Detections
                      </span>
                      <span className="font-semibold text-[#10B981]">
                        {frame.avg_confidence ? `${(frame.avg_confidence * 100).toFixed(0)}%` : '-'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {frame.categories.length > 0 ? (
                        frame.categories.slice(0, 3).map((c) => (
                          <span
                            key={c}
                            className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D]"
                          >
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-[#64748B]">No plastic detected</span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Frame Detail Modal */}
      {selectedFrame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1E293B]">
                  Frame #{selectedFrame.extracted_index} (Original Frame #{selectedFrame.frame_index})
                </h3>
                <p className="text-xs text-[#64748B]">
                  Timestamp: {selectedFrame.timestamp_formatted} ({selectedFrame.timestamp_seconds}s)
                </p>
              </div>
              <button
                onClick={() => setSelectedFrame(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#64748B]">Raw Frame</p>
                <img
                  src={getFileUrl(selectedFrame.frame_image_url)}
                  alt="Raw Frame"
                  className="w-full rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#14532D]">Annotated Frame</p>
                <img
                  src={getFileUrl(selectedFrame.annotated_frame_url)}
                  alt="Annotated Frame"
                  className="w-full rounded-xl border border-emerald-200"
                />
              </div>
              {selectedFrame.heatmap_frame_url && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-amber-700">
                    Detection Heatmap
                  </p>
                  <img
                    src={getFileUrl(selectedFrame.heatmap_frame_url)}
                    alt="Heatmap Frame"
                    className="w-full rounded-xl border border-amber-200"
                  />
                </div>
              )}
            </div>

            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Detections in Frame ({selectedFrame.detections.length})
              </h4>
              {selectedFrame.detections.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[#64748B]">
                        <th className="pb-2">Track ID</th>
                        <th className="pb-2">Category</th>
                        <th className="pb-2">Waste Stream</th>
                        <th className="pb-2">Confidence</th>
                        <th className="pb-2">Bounding Box</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedFrame.detections.map((d) => (
                        <tr key={d.detection_id}>
                          <td className="py-2 font-semibold text-[#14532D]">
                            {d.track_id !== null ? `ID #${d.track_id}` : '-'}
                          </td>
                          <td className="py-2 font-medium">{d.class_name}</td>
                          <td className="py-2">
                            <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getRecyclabilityBadgeClass(d.recyclability_status)}`}>
                              {d.recyclability_status || '-'}
                            </span>
                          </td>
                          <td className="py-2 text-[#10B981] font-semibold">
                            {(d.confidence * 100).toFixed(1)}%
                          </td>
                          <td className="py-2 font-mono text-[11px] text-[#64748B]">
                            ({d.box.x1}, {d.box.y1}, {d.box.x2}, {d.box.y2})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">No plastic waste detected in this frame.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
