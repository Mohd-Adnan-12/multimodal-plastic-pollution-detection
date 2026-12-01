import React, { useEffect, useState } from 'react';
import { Tags, RefreshCw, Package } from 'lucide-react';
import { fetchCategories } from '../services/api';

export default function CategoriesView() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const data = await fetchCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
            Supported Plastic Categories
          </h1>
          <p className="text-sm text-[#64748B]">
            Dynamically retrieved from the trained YOLOv8s model configuration (best.pt)
          </p>
        </div>
        <button
          onClick={loadCategories}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Counts
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading model classes...</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.class_id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-[#10B981]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
                      <Package className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#1E293B]">{cat.name}</h3>
                      <span className="text-[11px] font-medium text-[#64748B]">
                        Class ID: {cat.class_id}
                      </span>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-bold text-[#14532D]">
                    {cat.percentage}%
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#64748B]">{cat.description}</p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Observed Detections</span>
                  <span className="font-bold text-[#1E293B]">{cat.total_detections}</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#10B981]"
                    style={{ width: `${Math.min(100, cat.percentage)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
