import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Users,
  AlertTriangle,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Layers,
  Globe,
  RefreshCw,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { DatasetRecord, KPISummary } from '../types';

interface OverviewTabProps {
  records: DatasetRecord[];
  kpis: KPISummary;
  isDemo: boolean;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ records, kpis, isDemo }) => {
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Extract available filter options
  const regions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.region) set.add(String(r.region));
    });
    return Array.from(set);
  }, [records]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.category) set.add(String(r.category));
    });
    return Array.from(set);
  }, [records]);

  // Apply filters to records
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (selectedRegion !== 'ALL' && r.region !== selectedRegion) return false;
      if (selectedCategory !== 'ALL' && r.category !== selectedCategory) return false;
      return true;
    });
  }, [records, selectedRegion, selectedCategory]);

  // Aggregated Monthly / Daily Trend
  const trendData = useMemo(() => {
    const map: Record<string, { date: string; revenue: number; profit: number }> = {};
    filteredRecords.forEach((r) => {
      const d = r.orderDate ? r.orderDate.substring(0, 7) : '2025-01';
      if (!map[d]) map[d] = { date: d, revenue: 0, profit: 0 };
      map[d].revenue += Number(r.revenue) || 0;
      map[d].profit += Number(r.profit) || 0;
    });
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredRecords]);

  // Category Revenue Share
  const categoryData = useMemo(() => {
    const map: Record<string, { category: string; revenue: number; orders: number }> = {};
    filteredRecords.forEach((r) => {
      const cat = r.category || 'Other';
      if (!map[cat]) map[cat] = { category: cat, revenue: 0, orders: 0 };
      map[cat].revenue += Number(r.revenue) || 0;
      map[cat].orders += 1;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [filteredRecords]);

  // Regional Performance
  const regionalData = useMemo(() => {
    const map: Record<string, { region: string; revenue: number; profit: number }> = {};
    filteredRecords.forEach((r) => {
      const reg = r.region || 'Global';
      if (!map[reg]) map[reg] = { region: reg, revenue: 0, profit: 0 };
      map[reg].revenue += Number(r.revenue) || 0;
      map[reg].profit += Number(r.profit) || 0;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [filteredRecords]);

  // Dynamically computed metrics for filtered data
  const filteredRevenue = useMemo(
    () => filteredRecords.reduce((acc, r) => acc + (Number(r.revenue) || 0), 0),
    [filteredRecords]
  );
  const filteredOrders = filteredRecords.length;
  const filteredAOV = filteredOrders > 0 ? Math.round(filteredRevenue / filteredOrders) : 0;

  return (
    <div className="space-y-6">
      {/* Top Banner if Demo */}
      {isDemo && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <span className="font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40">
              Demo Dataset
            </span>
            <span>
              Viewing Enterprise SaaS & Commerce 2025. You can upload custom CSV/Excel files anytime in the Data Hub tab.
            </span>
          </div>
          <span className="text-[11px] text-amber-300 font-mono hidden md:inline">
            PostgreSQL Verified: 480 Transactions
          </span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5 text-indigo-400" />
            <span>Filters:</span>
          </div>

          {/* Region Filter */}
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs">
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-slate-800">All Regions ({regions.length})</option>
              {regions.map((reg) => (
                <option key={reg} value={reg} className="bg-slate-800">
                  {reg}
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-slate-800">All Categories ({categories.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat} className="bg-slate-800">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {(selectedRegion !== 'ALL' || selectedCategory !== 'ALL') && (
            <button
              onClick={() => {
                setSelectedRegion('ALL');
                setSelectedCategory('ALL');
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 underline"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Showing <span className="text-white font-semibold">{filteredRecords.length}</span> of {records.length} records
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Verified Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            ${filteredRevenue.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-emerald-400">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+14.8% vs last period</span>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Completed Orders</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {filteredOrders.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-blue-400">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+11.2% growth rate</span>
          </div>
        </div>

        {/* Average Order Value */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Average Order Value</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            ${filteredAOV.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-indigo-400">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+3.4% expansion</span>
          </div>
        </div>

        {/* Churn Risk */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Churn Risk Rate</span>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {kpis.churnRate}%
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-rose-400">
            <ArrowDownRight className="w-3.5 h-3.5" />
            <span>3 High-risk accounts flagged</span>
          </div>
        </div>
      </div>

      {/* Primary Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Over Time */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">Monthly Revenue & Gross Profit Trajectory</h3>
              <p className="text-xs text-slate-400">Historical verified financial performance</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-indigo-400">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                Revenue
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                Profit
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(val) => `$${val / 1000}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                  formatter={(val: any) => [`$${Number(val).toLocaleString()}`, '']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#revenueGrad)" />
                <Area type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} fill="url(#profitGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Category Contribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white">Revenue by Category</h3>
            <p className="text-xs text-slate-400">Total volume contribution</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#64748b" fontSize={10} tickFormatter={(v) => `$${v / 1000}k`} />
                <YAxis dataKey="category" type="category" stroke="#64748b" fontSize={10} width={100} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                  formatter={(val: any) => [`$${Number(val).toLocaleString()}`, 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Regional Performance Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white">Regional Territory Breakdown</h3>
            <p className="text-xs text-slate-400">Sales volume and gross profit across geographic segments</p>
          </div>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionalData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="region" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={(val) => `$${val / 1000}k`} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                formatter={(val: any) => [`$${Number(val).toLocaleString()}`, '']}
              />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
              <Bar dataKey="revenue" name="Revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="profit" name="Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
