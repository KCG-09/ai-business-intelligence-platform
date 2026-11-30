import React, { useState } from 'react';
import { X, Cloud, Terminal, Check, Copy, Server, ExternalLink, ShieldCheck, Database } from 'lucide-react';

interface DeploymentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeploymentModal: React.FC<DeploymentModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'render' | 'railway' | 'vercel' | 'docker'>('render');
  const [copied, setCopied] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl p-6 text-slate-100 shadow-2xl relative max-h-[85vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Cloud Architecture & Deployment Guide</h3>
            <p className="text-xs text-slate-400">FastAPI backend + PostgreSQL on Render/Railway, React on Vercel</p>
          </div>
        </div>

        {/* Platform Selection */}
        <div className="py-3 flex items-center gap-2 border-b border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('render')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'render'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Render (Backend + DB)
          </button>
          <button
            onClick={() => setActiveTab('railway')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'railway'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Railway (One-Click)
          </button>
          <button
            onClick={() => setActiveTab('vercel')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'vercel'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Vercel (Frontend)
          </button>
          <button
            onClick={() => setActiveTab('docker')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'docker'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Docker Compose (Local/VPS)
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs">
          {activeTab === 'render' && (
            <div className="space-y-3">
              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-white mb-1">Render Blueprint Deployment</h4>
                <p className="text-slate-400">
                  This repo includes a production <code className="text-indigo-300">render.yaml</code> specifying both the FastAPI web service and the managed PostgreSQL database.
                </p>
                <div className="mt-3 space-y-2 font-mono text-[11px]">
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-700 flex justify-between items-center">
                    <span>Build Command: pip install -r backend/requirements.txt && alembic upgrade head</span>
                    <button
                      onClick={() => copyToClipboard('pip install -r backend/requirements.txt && alembic upgrade head', 'r-build')}
                      className="text-slate-400 hover:text-white"
                    >
                      {copied === 'r-build' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-700 flex justify-between items-center">
                    <span>Start Command: uvicorn backend.main:app --host 0.0.0.0 --port $PORT</span>
                    <button
                      onClick={() => copyToClipboard('uvicorn backend.main:app --host 0.0.0.0 --port $PORT', 'r-start')}
                      className="text-slate-400 hover:text-white"
                    >
                      {copied === 'r-start' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'railway' && (
            <div className="space-y-3">
              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-white mb-1">Railway Cloud Deployment</h4>
                <p className="text-slate-400">
                  Using <code className="text-indigo-300">railway.json</code> and <code className="text-indigo-300">backend/Dockerfile</code>:
                </p>
                <div className="mt-3 bg-slate-900 p-3 rounded-lg border border-slate-700 font-mono text-[11px]">
                  railway login<br />
                  railway init<br />
                  railway add --database postgres<br />
                  railway up
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vercel' && (
            <div className="space-y-3">
              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-white mb-1">Vercel Frontend Deployment</h4>
                <p className="text-slate-400">
                  Vercel automatically builds using Vite with the included <code className="text-indigo-300">vercel.json</code> handling API rewrites to your cloud backend.
                </p>
                <div className="mt-3 bg-slate-900 p-3 rounded-lg border border-slate-700 font-mono text-[11px]">
                  npm run build<br />
                  Output directory: dist<br />
                  Framework: Vite
                </div>
              </div>
            </div>
          )}

          {activeTab === 'docker' && (
            <div className="space-y-3">
              <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-white mb-1">Full Stack Docker Compose</h4>
                <p className="text-slate-400">
                  Spins up PostgreSQL 16, the FastAPI ML backend, and the React production bundle together:
                </p>
                <div className="mt-3 bg-slate-900 p-3 rounded-lg border border-slate-700 font-mono text-[11px] flex justify-between items-center">
                  <span>docker compose up --build -d</span>
                  <button
                    onClick={() => copyToClipboard('docker compose up --build -d', 'docker-cmd')}
                    className="text-slate-400 hover:text-white"
                  >
                    {copied === 'docker-cmd' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
