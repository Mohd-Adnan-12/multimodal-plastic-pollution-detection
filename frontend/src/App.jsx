import React, { useState } from 'react';
import { Menu, Leaf } from 'lucide-react';
import LandingPage from './components/LandingPage';
import Sidebar, { NAV_ITEMS } from './components/Sidebar';
import DashboardView from './components/DashboardView';
import ImageDetectionView from './components/ImageDetectionView';
import VideoDetectionView from './components/VideoDetectionView';
import CategoriesView from './components/CategoriesView';
import AnalyticsView from './components/AnalyticsView';
import HistoryView from './components/HistoryView';
import AboutView from './components/AboutView';

export default function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (showLanding) {
    return (
      <LandingPage
        onGetStarted={() => {
          setShowLanding(false);
          setActiveTab('dashboard');
        }}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView onNavigate={setActiveTab} />;
      case 'image':
        return <ImageDetectionView />;
      case 'video':
        return <VideoDetectionView />;
      case 'categories':
        return <CategoriesView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'history':
        return <HistoryView />;
      case 'about':
        return <AboutView />;
      default:
        return <DashboardView onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFC] text-[#1E293B]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onBackToLanding={() => setShowLanding(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Mobile / Page Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <Leaf className="h-5 w-5 text-[#14532D]" />
              <span className="text-sm font-bold text-[#14532D]">EcoVision AI</span>
            </div>
            <span className="hidden text-xs font-semibold uppercase tracking-wider text-[#64748B] lg:inline">
              Multimodal Plastic Pollution Detection System / {currentNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-semibold text-[#14532D]">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              YOLOv8s + OpenAI CLIP Ready
            </span>
          </div>
        </header>

        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
