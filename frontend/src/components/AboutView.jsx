import React, { useEffect, useState } from 'react';
import { Info, Layers, Database, Award } from 'lucide-react';
import { fetchSystemInfo } from '../services/api';

export default function AboutView() {
  const [sysInfo, setSysInfo] = useState(null);

  useEffect(() => {
    fetchSystemInfo().then(setSysInfo).catch(console.error);
  }, []);

  const dataset = sysInfo?.dataset || {};
  const evalM = sysInfo?.model_evaluation || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
          About the Project
        </h1>
        <p className="text-sm text-[#64748B]">
          Multimodal Plastic Pollution Detection System — Architecture, Dataset & Model Benchmark
        </p>
      </div>

      {/* Problem & Solution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#14532D]">
            <Info className="h-5 w-5 text-[#10B981]" />
            Problem Statement
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
            Plastic waste pollution across coastlines, rivers, drainage networks, and urban spaces
            poses a severe ecological threat. Traditional manual monitoring and waste auditing are
            time-consuming, subjective, and unable to process large volumes of visual field
            observations efficiently.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#14532D]">
            <Layers className="h-5 w-5 text-[#10B981]" />
            Proposed Multimodal Solution
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
            This system integrates YOLOv8s object detection for fast visual localization, OpenCV
            and ByteTrack for video frame extraction and persistent object tracking, and OpenAI
            CLIP (ViT-B/32) for zero-shot recyclability reasoning and natural language image
            search across detected plastic waste crops.
          </p>
        </div>
      </div>

      {/* Multimodal Architecture */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="mb-4 text-base font-bold text-[#1E293B]">Multimodal Architecture</h2>
        <div className="space-y-3 text-xs sm:text-sm">
          <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
            <span className="font-bold text-[#14532D]">1. Image Branch:</span>{' '}
            Image Input → Validation & Preprocessing → YOLOv8s Object Detection → Bounding Boxes &
            Confidence Scores → Annotated Output & Reports
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
            <span className="font-bold text-[#14532D]">2. Video Branch:</span>{' '}
            Video Input → OpenCV Frame Extraction → YOLOv8s Detection → ByteTrack ID Tracking →
            H.264 Annotated Video & Frame Gallery
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
            <span className="font-bold text-[#14532D]">3. Vision-Language Branch (OpenAI CLIP):</span>{' '}
            Detected Plastic Crops + Natural Language Prompts → OpenAI CLIP (ViT-B/32) → Zero-Shot
            Recyclability Classification & Semantic Object Search
          </div>
        </div>
      </div>

      {/* Verified Dataset & Model Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#1E293B]">
            <Database className="h-5 w-5 text-[#14532D]" />
            Verified Dataset Information
          </h2>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Dataset Name</dt>
              <dd className="font-semibold text-[#1E293B]">{dataset.name || 'plastic-waste-detection-practice'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Source & License</dt>
              <dd className="font-semibold text-[#1E293B]">{dataset.source || 'Roboflow Universe (CC BY 4.0)'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Total Verified Images</dt>
              <dd className="font-semibold text-[#14532D]">{dataset.total_images || 2769}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Train / Valid / Test Split</dt>
              <dd className="font-semibold text-[#1E293B]">
                {dataset.splits
                  ? `${dataset.splits.train} / ${dataset.splits.valid} / ${dataset.splits.test}`
                  : '1938 / 554 / 277'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#64748B]">Classes Supported</dt>
              <dd className="font-semibold text-[#1E293B]">{dataset.num_classes || 10}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#1E293B]">
            <Award className="h-5 w-5 text-[#10B981]" />
            Model Architecture & Benchmark
          </h2>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Model Backbone</dt>
              <dd className="font-semibold text-[#1E293B]">{evalM.architecture || 'YOLOv8s (Small)'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Parameters / Compute</dt>
              <dd className="font-semibold text-[#1E293B]">11.13M params / 28.5 GFLOPs</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-[#64748B]">Test mAP@50 / mAP@50-95</dt>
              <dd className="font-semibold text-[#14532D]">91.9% / 78.6%</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#64748B]">Precision / Recall / F1</dt>
              <dd className="font-semibold text-[#1E293B]">91.6% / 85.7% / 88.5%</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
