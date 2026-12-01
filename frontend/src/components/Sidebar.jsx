import React from 'react';
import {
  LayoutDashboard,
  Image as ImageIcon,
  Video,
  Tags,
  BarChart3,
  History,
  Info,
  Leaf,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  Home,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'image', label: 'Image Detection', icon: ImageIcon },
  { id: 'video', label: 'Video Detection', icon: Video },
  { id: 'categories', label: 'Plastic Categories', icon: Tags },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'history', label: 'Analysis History', icon: History },
  { id: 'about', label: 'About Project', icon: Info },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onBackToLanding,
}) {
  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-white">
            <Leaf className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#14532D]">EcoVision AI</p>
              <p className="truncate text-[11px] text-[#64748B]">Plastic Detection</p>
            </div>
          )}
        </div>

        {/* Desktop collapse button */}
        <button
          onClick={onToggleCollapse}
          className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        {/* Mobile close button */}
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              title={collapsed ? item.label : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#DCFCE7] text-[#14532D] font-semibold shadow-2xs'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B]'
              }`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 ${
                  isActive ? 'text-[#14532D]' : 'text-slate-400'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {isActive && !collapsed && (
                <span className="ml-auto h-2 w-2 rounded-full bg-[#10B981]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer: Back to Landing & User Profile */}
      <div className="border-t border-slate-200 p-3 space-y-2">
        <button
          onClick={onBackToLanding}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#14532D] cursor-pointer"
          title="Back to Landing Page"
        >
          <Home className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Landing Page</span>}
        </button>

        <div className="flex items-center gap-2.5 rounded-xl bg-[#F8FAFC] p-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white">
            <User className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#1E293B]">Researcher</p>
              <p className="truncate text-[11px] text-[#64748B]">Environmental AI Lab</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
