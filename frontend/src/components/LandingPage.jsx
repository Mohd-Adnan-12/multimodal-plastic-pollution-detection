import React from 'react';
import {
  Leaf,
  Image as ImageIcon,
  Video,
  Sparkles,
  ArrowRight,
  Layers,
} from 'lucide-react';

export default function LandingPage({ onGetStarted }) {
  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] text-[#1E293B]">
      {/* Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="flex w-full items-center justify-between px-6 py-3.5 lg:px-12">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-[#14532D]">
                EcoVision AI
              </span>
              <span className="block text-[11px] font-medium text-[#64748B]">
                Plastic Pollution Intelligence
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#64748B] md:flex">
            <button onClick={() => scrollTo('overview')} className="hover:text-[#14532D] transition-colors cursor-pointer">
              Overview
            </button>
            <button onClick={() => scrollTo('features')} className="hover:text-[#14532D] transition-colors cursor-pointer">
              Features
            </button>
            <button onClick={() => scrollTo('architecture')} className="hover:text-[#14532D] transition-colors cursor-pointer">
              How It Works
            </button>
          </nav>

          <button
            onClick={onGetStarted}
            className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#166534] cursor-pointer"
          >
            Enter Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative w-full overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="grid w-full grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:px-12 lg:py-24">
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3.5 py-1.5 text-xs font-semibold text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5" />
              Multimodal Environmental AI Platform
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#1E293B] sm:text-5xl lg:leading-[1.12]">
              Multimodal Plastic Pollution Detection System
            </h1>

            <p className="mt-4 text-lg font-semibold text-[#10B981]">
              “AI-Powered Plastic Waste Detection for a Cleaner and Sustainable Environment.”
            </p>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#64748B]">
              An intelligent environmental monitoring platform that combines YOLOv8s object
              detection, ByteTrack video tracking, and OpenAI CLIP vision-language reasoning to
              detect, classify, and search plastic pollution across images and videos.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#166534] cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => scrollTo('features')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#1E293B] transition hover:bg-slate-50 cursor-pointer"
              >
                Explore Features
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-100 pt-6 sm:max-w-lg">
              <div>
                <p className="text-2xl font-bold text-[#14532D]">YOLOv8 + CLIP</p>
                <p className="text-xs font-medium text-[#64748B]">Vision-Language Core</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#14532D]">10</p>
                <p className="text-xs font-medium text-[#64748B]">Trained Plastic Classes</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#14532D]">91.9%</p>
                <p className="text-xs font-medium text-[#64748B]">Test mAP@50 (YOLOv8s)</p>
              </div>
            </div>
          </div>

          {/* Multimodal AI Inference Pipeline Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 shadow-lg">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                  <span className="text-xs font-semibold text-[#1E293B]">
                    Multimodal AI Inference Pipeline
                  </span>
                </div>
                <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                  Active
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#14532D]">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1E293B]">Image Detection</p>
                    <p className="text-xs text-[#64748B]">YOLOv8s bounding-box localization & scoring</p>
                  </div>
                  <span className="text-xs font-semibold text-[#10B981]">Real-time</span>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#14532D]">
                    <Video className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1E293B]">Video Frame & ByteTrack</p>
                    <p className="text-xs text-[#64748B]">Frame extraction, ID tracking & H.264 render</p>
                  </div>
                  <span className="text-xs font-semibold text-[#10B981]">Tracked</span>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#14532D]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1E293B]">OpenAI CLIP Reasoning</p>
                    <p className="text-xs text-[#64748B]">Zero-shot recyclability & natural language crop search</p>
                  </div>
                  <span className="text-xs font-semibold text-[#10B981]">Vision-Language</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Project Overview */}
      <section id="overview" className="w-full px-6 py-16 lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-[#1E293B] sm:text-3xl">
            Addressing Global Plastic Pollution with Multimodal AI
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#64748B]">
            Plastic waste accumulates rapidly across shorelines, urban drainage systems, parks, and
            waterways. Manual auditing is slow, inconsistent, and difficult to scale. By combining
            YOLOv8s object detection, ByteTrack video tracking, and OpenAI CLIP vision-language
            reasoning, this platform automates detection, recyclability classification, and reporting.
          </p>
        </div>

        {/* Key Features */}
        <div id="features" className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:shadow-md">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <ImageIcon className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#1E293B]">1. Image-Based Detection</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Upload field photographs to automatically localize plastic items across 10 trained
              categories using YOLOv8s, complete with confidence scores, bounding boxes, and
              downloadable reports.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:shadow-md">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <Video className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#1E293B]">2. Video-Based Detection</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Extract frames at configurable intervals, track unique plastic objects across frames
              with ByteTrack to reduce overcounting, inspect frame galleries, and export annotated MP4s.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:shadow-md">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#1E293B]">3. Vision-Language Reasoning (CLIP)</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Uses OpenAI CLIP on detected object crops to classify recyclability (PET/PP,
              Single-Use / Landfill, Styrofoam) and enable natural language search within images.
            </p>
          </div>
        </div>
      </section>

      {/* How the System Works */}
      <section id="architecture" className="w-full border-t border-slate-200 bg-white py-16">
        <div className="w-full px-6 lg:px-12">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold text-[#1E293B] sm:text-3xl">How the System Works</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Three integrated visual and vision-language pipelines unified under a single analytics backend
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {[
              {
                title: 'Image Pipeline',
                steps: [
                  'Upload & validate JPG/PNG image',
                  'YOLOv8s object detection inference',
                  'Bounding box annotation & scoring',
                  'Database storage & CSV/JSON/PDF export',
                ],
              },
              {
                title: 'Video Pipeline',
                steps: [
                  'Upload MP4/AVI/MOV & read metadata',
                  'OpenCV interval frame extraction',
                  'YOLOv8 + ByteTrack object tracking',
                  'H.264 annotated video & frame gallery',
                ],
              },
              {
                title: 'Vision-Language Pipeline (CLIP)',
                steps: [
                  'Crop detected plastic bounding boxes',
                  'Encode crops & expert prompts via CLIP',
                  'Classify recyclability stream',
                  'Rank crops via natural language search',
                ],
              },
            ].map((branch) => (
              <div key={branch.title} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
                <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#14532D]">
                  <Layers className="h-5 w-5 text-[#10B981]" />
                  {branch.title}
                </h3>
                <ul className="space-y-3">
                  {branch.steps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
