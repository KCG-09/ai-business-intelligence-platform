
import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  RefreshCw,
  Filter,
  Search,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { AuditLog } from '../types';

interface AuditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string | null;
}

export const AuditLogModal: React.FC<AuditLogModalProps> = ({
  isOpen,
  onClose,
  token,
}) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterAction, setFilterAction] = useState<string>('ALL');

  const fetchLogs = async () => {
    if (!token) {
      console.error('No authentication token available');
      setLogs([]);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/audit-logs', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        console.error('Failed to fetch audit logs:', res.status);
        return;
      }

      const data = await res.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && token) {
      fetchLogs();
    }
  }, [isOpen, token]);

  if (!isOpen) return null;

  const filteredLogs = logs.filter((log) => {
    if (filterAction !== 'ALL' && !log.action.includes(filterAction)) {
      return false;
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl p-6 text-slate-100 shadow-2xl relative max-h-[85vh] flex flex-col">

        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">
                System Audit & Governance Logs
              </h3>
              <p className="text-xs text-slate-400">
                Tamper-evident audit trail of data access, ML executions, and auth
              </p>
            </div>
          </div>

          <button
            onClick={fetchLogs}
            disabled={loading}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Filter */}
        <div className="py-3 flex items-center gap-3 text-xs">
          <span className="text-slate-400 font-medium">Filter Action:</span>

          <div className="flex gap-1.5">
            {['ALL', 'AUTH', 'DATASET', 'AI_ANALYST'].map((act) => (
              <button
                key={act}
                onClick={() => setFilterAction(act)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  filterAction === act
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {act}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/90 text-slate-300 sticky top-0 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Action Event</th>
                <th className="px-4 py-2.5">Resource</th>
                <th className="px-4 py-2.5">Client IP</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800 font-mono text-slate-300">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2 text-slate-400 text-[11px]">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>

                  <td className="px-4 py-2 font-sans font-medium text-white">
                    {log.userEmail}
                  </td>

                  <td className="px-4 py-2 text-indigo-400 font-bold">
                    {log.action}
                  </td>

                  <td className="px-4 py-2 text-slate-300 text-[11px]">
                    {log.resource}
                  </td>

                  <td className="px-4 py-2 text-slate-400 text-[11px]">
                    {log.ipAddress}
                  </td>

                  <td className="px-4 py-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredLogs.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    {loading
                      ? 'Loading audit logs...'
                      : 'No audit logs recorded for this category yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
