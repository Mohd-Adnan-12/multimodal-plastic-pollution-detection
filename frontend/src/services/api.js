import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 120000,
});

export const getFileUrl = (relativePath) => {
  if (!relativePath) return '';
  if (relativePath.startsWith('http')) return relativePath;
  return `${API_BASE}${relativePath}`;
};

export const fetchHealth = async () => {
  const { data } = await apiClient.get('/health');
  return data;
};

export const fetchSystemInfo = async () => {
  const { data } = await apiClient.get('/api/v1/system/info');
  return data;
};

export const fetchDashboardStats = async () => {
  const { data } = await apiClient.get('/api/v1/dashboard');
  return data;
};

export const analyzeImage = async (
  file,
  confidenceThreshold = 0.25,
  iouThreshold = 0.45,
  enableClip = false
) => {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post('/api/v1/images/analyze', formData, {
    params: {
      confidence_threshold: confidenceThreshold,
      iou_threshold: iouThreshold,
      enable_clip: enableClip,
    },
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const searchImageWithClip = async (analysisId, query, topK = 5) => {
  const { data } = await apiClient.post(`/api/v1/images/${analysisId}/search`, {
    query,
    top_k: topK,
  });
  return data;
};

export const uploadVideoForAnalysis = async (
  file,
  { intervalMode = 'seconds', intervalValue = 1.0, confidenceThreshold = 0.25, enableTracking = true },
  onUploadProgress
) => {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post('/api/v1/videos/analyze', formData, {
    params: {
      interval_mode: intervalMode,
      interval_value: intervalValue,
      confidence_threshold: confidenceThreshold,
      enable_tracking: enableTracking,
    },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 300000,
    onUploadProgress,
  });
  return data;
};

export const fetchVideoStatus = async (analysisId) => {
  const { data } = await apiClient.get(`/api/v1/videos/${analysisId}/status`);
  return data;
};

export const cancelVideoProcessing = async (analysisId) => {
  const { data } = await apiClient.post(`/api/v1/videos/${analysisId}/cancel`);
  return data;
};

export const analyzeText = async (text) => {
  const { data } = await apiClient.post('/api/v1/text/analyze', { text });
  return data;
};

export const fetchCategories = async () => {
  const { data } = await apiClient.get('/api/v1/categories');
  return data;
};

export const fetchHistory = async (params = {}) => {
  const { data } = await apiClient.get('/api/v1/history', { params });
  return data;
};

export const fetchHistoryDetail = async (analysisId) => {
  const { data } = await apiClient.get(`/api/v1/history/${analysisId}`);
  return data;
};

export const deleteHistoryRecord = async (analysisId) => {
  const { data } = await apiClient.delete(`/api/v1/history/${analysisId}`);
  return data;
};

export const getReportExportUrl = ({ format = 'csv', analysisId = null, modality = null }) => {
  const params = new URLSearchParams({ format });
  if (analysisId) params.set('analysis_id', analysisId);
  if (modality) params.set('modality', modality);
  return `${API_BASE}/api/v1/reports/export?${params.toString()}`;
};
