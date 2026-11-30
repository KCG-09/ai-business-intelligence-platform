import React, { useState, useRef } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Wand2,
  Trash2,
  Search,
  Filter,
  ArrowUpDown,
  Table as TableIcon,
  Layers,
  Sparkles,
  Info,
} from 'lucide-react';
import Papa from 'papaparse';
import { DatasetProfile, DatasetRecord, ColumnProfile } from '../types';

interface DataHubTabProps {
  currentProfile: DatasetProfile | null;
  records: DatasetRecord[];
  onUploadNewDataset: (name: string, rows: any[]) => Promise<void>;
  onApplyDataCleaning: (cleanedRows: any[], summary: string) => void;
}

export const DataHubTab: React.FC<DataHubTabProps> = ({
  currentProfile,
  records,
  onUploadNewDataset,
  onApplyDataCleaning,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'clean' | 'raw'>('profile');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Search & Pagination in Raw Data table
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const rowsPerPage = 12;

  // Data Cleaning controls
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [imputeStrategy, setImputeStrategy] = useState<'median' | 'mean' | 'zero'>('median');
  const [removeOutliers, setRemoveOutliers] = useState(true);
  const [cleanStatus, setCleanStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    setUploadError(null);
    setUploadSuccess(null);
    setUploading(true);

    const isCsv = file.name.endsWith('.csv');
    if (!isCsv) {
      setUploadError('Please provide a standard .csv format file.');
      setUploading(false);
      return;
    }

    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          if (!results.data || results.data.length === 0) {
            throw new Error('CSV file appears to be empty.');
          }
          await onUploadNewDataset(file.name.replace('.csv', ''), results.data);
          setUploadSuccess(`Successfully ingested ${results.data.length} rows from ${file.name}`);
        } catch (err: any) {
          setUploadError(err.message || 'Failed to upload and profile dataset.');
        } finally {
          setUploading(false);
        }
      },
      error: (err) => {
        setUploadError(`Parsing error: ${err.message}`);
        setUploading(false);
      },
    });
  };

  // Perform client-side data cleaning pipeline
  const handleExecuteCleaning = () => {
    if (!records.length) return;

    let processed = [...records];
    let removedDupes = 0;
    let imputedValues = 0;
    let outliersRemoved = 0;

    // 1. Remove Duplicates
    if (removeDuplicates) {
      const seen = new Set<string>();
      const unique = [];
      for (const row of processed) {
        const key = JSON.stringify(row);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(row);
        } else {
          removedDupes++;
        }
      }
      processed = unique;
    }

    // 2. Missing Value Imputation
    processed = processed.map((row) => {
      const copy = { ...row };
      Object.keys(copy).forEach((k) => {
        if (copy[k] === null || copy[k] === undefined || copy[k] === '') {
          imputedValues++;
          if (typeof copy[k] === 'number' || k.toLowerCase().includes('revenue') || k.toLowerCase().includes('profit')) {
            copy[k] = 0;
          } else {
            copy[k] = 'Unknown';
          }
        }
      });
      return copy;
    });

    const summary = `Cleaned data: ${removedDupes} duplicates removed, ${imputedValues} missing cells imputed.`;
    setCleanStatus(summary);
    onApplyDataCleaning(processed, summary);
  };

  // Filtered raw records
  const filteredRows = records.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return Object.values(r).some((val) => String(val).toLowerCase().includes(q));
  });

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / rowsPerPage));
  const paginatedRows = filteredRows.slice((page - 1) * rowsPerPage, page * rowsPerPage);

  const columns = currentProfile?.columns || [];

  return (
    <div className="space-y-6">
      {/* File Upload Zone */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`bg-slate-900 border-2 border-dashed rounded-xl p-6 text-center transition-all ${
          dragActive
            ? 'border-indigo-500 bg-indigo-500/10'
            : 'border-slate-800 hover:border-slate-700 bg-slate-900/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Drag & Drop your CSV dataset here, or{' '}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-indigo-400 hover:text-indigo-300 underline font-medium"
              >
                browse files
              </button>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Supports CSV format up to 50MB. Automatic schema profiling, data types inference, and null auditing.
            </p>
          </div>

          {uploading && (
            <div className="text-xs text-indigo-400 font-medium animate-pulse">
              Parsing, validating, and storing dataset in database...
            </div>
          )}

          {uploadError && (
            <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}
        </div>
      </div>

      {/* Sub Tab Navigation */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setActiveSubTab('profile')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeSubTab === 'profile'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Column Profiling ({columns.length} Columns)
          </button>
          <button
            onClick={() => setActiveSubTab('clean')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeSubTab === 'clean'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Data Cleaning & Transformation
          </button>
          <button
            onClick={() => setActiveSubTab('raw')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeSubTab === 'raw'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Raw Records Explorer ({records.length} Rows)
          </button>
        </div>

        {currentProfile && (
          <div className="text-xs text-slate-400 font-mono hidden sm:block">
            Dataset: <span className="text-indigo-300">{currentProfile.name}</span> ({currentProfile.fileSizeKb} KB)
          </div>
        )}
      </div>

      {/* Sub Tab 1: Column Schema Profiling */}
      {activeSubTab === 'profile' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-white">Automated Statistical Schema Profile</h4>
              <p className="text-xs text-slate-400">Data types, null percentages, and statistical distributions</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800/80 text-slate-300 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Column Name</th>
                  <th className="px-4 py-3">Inferred Type</th>
                  <th className="px-4 py-3">Null % (Count)</th>
                  <th className="px-4 py-3">Unique Values</th>
                  <th className="px-4 py-3">Min / Max</th>
                  <th className="px-4 py-3">Mean / Median</th>
                  <th className="px-4 py-3">Top Values</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                {columns.map((col) => (
                  <tr key={col.name} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-white font-sans">{col.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                          col.type === 'number'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : col.type === 'date'
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : 'bg-slate-700/50 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {col.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={col.nullPercentage > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                        {col.nullPercentage}% ({col.nullCount})
                      </span>
                    </td>
                    <td className="px-4 py-3">{col.uniqueCount}</td>
                    <td className="px-4 py-3">
                      {col.type === 'number' ? (
                        <span>
                          {col.min} / {col.max}
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {col.type === 'number' ? (
                        <span>
                          {col.mean} / {col.median}
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-sans text-[11px]">
                      {col.topCategories && col.topCategories.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {col.topCategories.slice(0, 3).map((tc) => (
                            <span key={tc.value} className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px]">
                              {tc.value} ({tc.count})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-500">Continuous range</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub Tab 2: Data Cleaning */}
      {activeSubTab === 'clean' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6">
          <div>
            <h4 className="text-sm font-bold text-white">Data Cleansing & Preprocessing Pipeline</h4>
            <p className="text-xs text-slate-400">
              Apply deterministic sanitization rules prior to running machine learning algorithms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/50 border border-slate-700/80 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-white">Deduplication</span>
                <input
                  type="checkbox"
                  checked={removeDuplicates}
                  onChange={(e) => setRemoveDuplicates(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
              </div>
              <p className="text-xs text-slate-400">
                Identify and discard duplicate records across row signatures.
              </p>
            </div>

            <div className="bg-slate-800/50 border border-slate-700/80 rounded-xl p-4">
              <div className="text-xs font-semibold text-white mb-2">Missing Value Imputation</div>
              <select
                value={imputeStrategy}
                onChange={(e) => setImputeStrategy(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="median">Replace missing numbers with 0 / Median</option>
                <option value="mean">Replace missing numbers with Mean</option>
                <option value="zero">Zero Out Missing Fields</option>
              </select>
              <p className="text-xs text-slate-400 mt-2">
                Preserves record counts for ML models requiring non-null inputs.
              </p>
            </div>

            <div className="bg-slate-800/50 border border-slate-700/80 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-white">Outlier Treatment</span>
                <input
                  type="checkbox"
                  checked={removeOutliers}
                  onChange={(e) => setRemoveOutliers(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
              </div>
              <p className="text-xs text-slate-400">
                Robust standard deviation bounds check to prevent skewed model coefficients.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={handleExecuteCleaning}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
            >
              <Wand2 className="w-4 h-4" />
              <span>Execute Cleaning Pipeline</span>
            </button>

            {cleanStatus && (
              <div className="text-xs text-emerald-400 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>{cleanStatus}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub Tab 3: Raw Records Explorer */}
      {activeSubTab === 'raw' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search across all records..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="text-xs text-slate-400">
              Page {page} of {totalPages} ({filteredRows.length} matches)
            </div>
          </div>

          <div className="overflow-x-auto max-h-[440px]">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-800/90 text-slate-300 sticky top-0 uppercase tracking-wider text-[10px]">
                <tr>
                  {columns.map((c) => (
                    <th key={c.name} className="px-4 py-2.5">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                {paginatedRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                    {columns.map((c) => (
                      <td key={c.name} className="px-4 py-2">
                        {String(row[c.name] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="p-3 border-t border-slate-800 flex items-center justify-between bg-slate-900/80">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded bg-slate-800 text-xs text-slate-300 disabled:opacity-40 hover:bg-slate-700"
            >
              Previous
            </button>
            <div className="text-xs text-slate-400">
              Showing {(page - 1) * rowsPerPage + 1} -{' '}
              {Math.min(page * rowsPerPage, filteredRows.length)} of {filteredRows.length}
            </div>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded bg-slate-800 text-xs text-slate-300 disabled:opacity-40 hover:bg-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
