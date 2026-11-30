import React from 'react';
import {
  BarChart3,
  Database,
  ShieldCheck,
  Sparkles,
  Cloud,
  FileText,
  LogOut,
  UserCheck,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { User, DatasetProfile } from '../types';

interface NavbarProps {
  user: User | null;
  datasets: DatasetProfile[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  activeTab: 'overview' | 'data-hub' | 'ml-suite' | 'ask-data' | 'audit-logs';
  onSelectTab: (tab: 'overview' | 'data-hub' | 'ml-suite' | 'ask-data' | 'audit-logs') => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenDeployment: () => void;
  onOpenAudit: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  datasets,
  activeDatasetId,
  onSelectDataset,
  activeTab,
  onSelectTab,
  onOpenAuth,
  onLogout,
  onOpenDeployment,
  onOpenAudit,
}) => {
  const activeDataset = datasets.find((d) => d.id === activeDatasetId);

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                  Enterprise BI
                </span>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  ML + AI
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">Production Business Intelligence & Analytics</p>
            </div>
          </div>

          {/* Dataset Switcher */}
          <div className="hidden md:flex items-center gap-2 bg-slate-800/80 border border-slate-700/80 rounded-lg px-3 py-1.5">
            <Database className="w-4 h-4 text-indigo-400" />
            <select
              value={activeDatasetId}
              onChange={(e) => onSelectDataset(e.target.value)}
              className="bg-transparent text-xs text-slate-200 font-medium focus:outline-none cursor-pointer pr-4"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id} className="bg-slate-800 text-slate-200">
                  {d.name} {d.isDemo ? '(Demo Dataset)' : ''}
                </option>
              ))}
            </select>
            {activeDataset?.isDemo && (
              <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-medium">
                Demo
              </span>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenDeployment}
              className="hidden lg:flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
              title="Cloud Deployment & Architecture"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-400" />
              <span>Deploy Guide</span>
            </button>

            <button
              onClick={onOpenAudit}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
              title="Audit Logs & Governance"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Audit Logs</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold text-slate-200">{user.name}</div>
                  <div className="text-[10px] text-slate-400 capitalize">{user.role}</div>
                </div>
                <button
                  onClick={onLogout}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto space-x-1 py-2 border-t border-slate-800/80 scrollbar-none text-xs">
          <button
            onClick={() => onSelectTab('overview')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Dashboard & KPIs</span>
          </button>

          <button
            onClick={() => onSelectTab('data-hub')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              activeTab === 'data-hub'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Data Hub (Upload & Clean)</span>
          </button>

          <button
            onClick={() => onSelectTab('ml-suite')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              activeTab === 'ml-suite'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>ML Analytics (Forecast & Churn)</span>
          </button>

          <button
            onClick={() => onSelectTab('ask-data')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              activeTab === 'ask-data'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Ask Your Data (AI Analyst)</span>
          </button>

          <button
            onClick={() => onSelectTab('audit-logs')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              activeTab === 'audit-logs'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Governance & Audit</span>
          </button>
        </div>
      </div>
    </header>
  );
};
