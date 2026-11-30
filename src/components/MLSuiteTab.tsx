import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  TrendingUp,
  Users,
  UserMinus,
  Sparkles,
  Sliders,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  Info,
} from 'lucide-react';
import {
  LineChart,
  Line,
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
import {
  DatasetRecord,
  AnomalyResult,
  ForecastingResult,
  RFMResult,
  ChurnResult,
} from '../types';
import { detectAnomalies, forecastSales, calculateRFMSegments, predictChurn } from '../utils/mlEngine';

interface MLSuiteTabProps {
  records: DatasetRecord[];
}

export const MLSuiteTab: React.FC<MLSuiteTabProps> = ({ records }) => {
  const [activeML, setActiveML] = useState<'anomaly' | 'forecast' | 'rfm' | 'churn'>('forecast');

  // Anomaly parameters
  const [anomalyThreshold, setAnomalyThreshold] = useState<number>(2.0);
  const [anomalyMetric, setAnomalyMetric] = useState<string>('revenue');

  // Forecast parameters
  const [forecastHorizon, setForecastHorizon] = useState<number>(30);

  // Memoized ML model executions
  const anomalyData: AnomalyResult = useMemo(() => {
    return detectAnomalies(records, anomalyMetric, anomalyThreshold);
  }, [records, anomalyMetric, anomalyThreshold]);

  const forecastData: ForecastingResult = useMemo(() => {
    return forecastSales(records, forecastHorizon, 'revenue');
  }, [records, forecastHorizon]);

  const rfmData: RFMResult = useMemo(() => {
    return calculateRFMSegments(records);
  }, [records]);

  const churnData: ChurnResult = useMemo(() => {
    return predictChurn(records);
  }, [records]);

  return (
    <div className="space-y-6">
      {/* ML Suite Navigation Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Machine Learning & Predictive Engine</span>
          </h3>
          <p className="text-xs text-slate-400">
            Real algorithmic models with cross-validation and statistical evaluation metrics
          </p>
        </div>

        {/* Algorithm Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveML('forecast')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              activeML === 'forecast'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Sales Forecasting</span>
          </button>

          <button
            onClick={() => setActiveML('anomaly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              activeML === 'anomaly'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Anomaly Detection</span>
          </button>

          <button
            onClick={() => setActiveML('rfm')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              activeML === 'rfm'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>RFM Customer Segmentation</span>
          </button>

          <button
            onClick={() => setActiveML('churn')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              activeML === 'churn'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <UserMinus className="w-3.5 h-3.5" />
            <span>Churn Risk Prediction</span>
          </button>
        </div>
      </div>

      {/* 1. SALES FORECASTING */}
      {activeML === 'forecast' && (
        <div className="space-y-6">
          {/* Controls & Evaluation Scorecard */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <label className="text-xs font-semibold text-white mb-2 block">Forecast Horizon</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[7, 14, 30, 60].map((days) => (
                    <button
                      key={days}
                      onClick={() => setForecastHorizon(days)}
                      className={`py-1.5 rounded text-xs font-medium transition-colors ${
                        forecastHorizon === days
                          ? 'bg-indigo-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3">
                Algorithm: <span className="text-indigo-300">Holt's Linear Exponential Smoothing</span> with 95% Confidence Interval bands.
              </p>
            </div>

            {/* Metrics */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Mean Absolute Error (MAE)</span>
              <div className="text-xl font-bold text-white mt-1">${forecastData.metrics.mae.toLocaleString()}</div>
              <p className="text-[11px] text-slate-500 mt-1">Average dollar deviation per point</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Root Mean Squared Error (RMSE)</span>
              <div className="text-xl font-bold text-white mt-1">${forecastData.metrics.rmse.toLocaleString()}</div>
              <p className="text-[11px] text-slate-500 mt-1">Penalizes large outlier fluctuations</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">R² Coefficient of Determination</span>
              <div className="text-xl font-bold text-emerald-400 mt-1">
                {(forecastData.metrics.r2 * 100).toFixed(1)}%
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Variance explained by trend model</p>
            </div>
          </div>

          {/* Time Series Forecast Chart */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-bold text-white">Sales Trajectory & Projected {forecastHorizon}-Day Forecast</h4>
                <p className="text-xs text-slate-400">Historical actual values vs smoothed model & future bounds</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block"></span>
                  Historical Actual
                </span>
                <span className="flex items-center gap-1 text-indigo-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                  Forecast & Fitted
                </span>
                <span className="flex items-center gap-1 text-indigo-300/50">
                  <span className="w-2.5 h-2.5 rounded bg-indigo-500/20 border border-indigo-500/40 inline-block"></span>
                  95% Confidence Band
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecastData.points} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ciGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#818cf8" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#818cf8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `$${v / 1000}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                    formatter={(val: any, name: string) => [
                      val !== undefined ? `$${Number(val).toLocaleString()}` : '-',
                      name === 'actual' ? 'Historical Actual' : name === 'forecast' ? 'Forecast / Fitted' : name,
                    ]}
                  />
                  <Area type="monotone" dataKey="upperBound" stroke="#818cf8" strokeDasharray="3 3" fill="url(#ciGrad)" name="Upper 95% Bound" />
                  <Area type="monotone" dataKey="lowerBound" stroke="#818cf8" strokeDasharray="3 3" fill="transparent" name="Lower 95% Bound" />
                  <Line type="monotone" dataKey="actual" stroke="#94a3b8" strokeWidth={2} dot={false} name="actual" />
                  <Line type="monotone" dataKey="forecast" stroke="#6366f1" strokeWidth={2.5} dot={false} name="forecast" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 2. ANOMALY DETECTION */}
      {activeML === 'anomaly' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Target Metric</label>
                <select
                  value={anomalyMetric}
                  onChange={(e) => setAnomalyMetric(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-xs text-white rounded-lg px-3 py-1.5 focus:outline-none"
                >
                  <option value="revenue">Revenue</option>
                  <option value="profit">Gross Profit</option>
                  <option value="quantity">Units Sold</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Sensitivity Threshold (MAD Multiplier)</span>
                  <span className="text-indigo-400 font-mono font-bold">{anomalyThreshold.toFixed(1)}σ</span>
                </div>
                <input
                  type="range"
                  min="1.5"
                  max="3.5"
                  step="0.1"
                  value={anomalyThreshold}
                  onChange={(e) => setAnomalyThreshold(parseFloat(e.target.value))}
                  className="w-48 accent-indigo-500"
                />
              </div>
            </div>

            <div className="text-right">
              <div className="text-xl font-bold text-amber-400">{anomalyData.anomalyCount} Incidents</div>
              <div className="text-xs text-slate-400">
                {anomalyData.anomalyPercentage}% of {anomalyData.totalPoints} records flagged
              </div>
            </div>
          </div>

          {/* Anomaly Records Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white">Flagged Statistical Incidents</h4>
              <p className="text-xs text-slate-400">Detected using Median Absolute Deviation (MAD) robust Z-scoring</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-800/80 text-slate-300 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Record ID</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Actual Value</th>
                    <th className="px-4 py-3">Expected Baseline</th>
                    <th className="px-4 py-3">Anomaly Score</th>
                    <th className="px-4 py-3">Diagnostic Analysis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {anomalyData.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 text-indigo-300">{item.id}</td>
                      <td className="px-4 py-3 text-slate-400">{item.date}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                            item.severity === 'Critical'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {item.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-white">${item.actualValue.toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-400">${item.expectedValue.toLocaleString()}</td>
                      <td className="px-4 py-3 font-bold text-indigo-400">{item.anomalyScore.toFixed(2)}</td>
                      <td className="px-4 py-3 text-slate-300 font-sans text-[11px]">{item.reason}</td>
                    </tr>
                  ))}
                  {anomalyData.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No anomalies detected at the current sensitivity threshold ({anomalyThreshold}σ).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. RFM SEGMENTATION */}
      {activeML === 'rfm' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rfmData.segments.map((seg) => (
              <div key={seg.segment} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">{seg.segment}</span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {seg.percentage}% of cohort
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mb-3">{seg.description}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-800/80 mb-3 font-mono">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Customers</span>
                      <span className="font-bold text-white">{seg.customerCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Total Value</span>
                      <span className="font-bold text-emerald-400">${seg.totalRevenue.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
                <div className="text-[11px] bg-slate-800/60 rounded-lg p-2.5 border border-slate-700/60 text-slate-300">
                  <span className="text-indigo-400 font-semibold block mb-0.5">Recommended Action:</span>
                  {seg.recommendation}
                </div>
              </div>
            ))}
          </div>

          {/* Top Customers List */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white">Top Scored Accounts (Recency, Frequency, Monetary)</h4>
              <p className="text-xs text-slate-400">Calculated based on quintile quintile clustering</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-800/80 text-slate-300 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Assigned Segment</th>
                    <th className="px-4 py-3">RFM Score</th>
                    <th className="px-4 py-3">Recency (Days)</th>
                    <th className="px-4 py-3">Order Frequency</th>
                    <th className="px-4 py-3">Lifetime Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {rfmData.topCustomers.map((cust) => (
                    <tr key={cust.customerId} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-semibold text-white font-sans">{cust.customerName}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                          {cust.segment}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-indigo-400">{cust.rfmScore}</td>
                      <td className="px-4 py-3">{cust.recency} days ago</td>
                      <td className="px-4 py-3">{cust.frequency} orders</td>
                      <td className="px-4 py-3 font-bold text-emerald-400">${cust.monetary.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. CHURN PREDICTION */}
      {activeML === 'churn' && (
        <div className="space-y-6">
          {/* Model Performance Scorecard */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Accuracy</span>
              <div className="text-lg font-bold text-white mt-1">
                {(churnData.evaluation.accuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Precision</span>
              <div className="text-lg font-bold text-white mt-1">
                {(churnData.evaluation.precision * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Recall</span>
              <div className="text-lg font-bold text-white mt-1">
                {(churnData.evaluation.recall * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">F1-Score</span>
              <div className="text-lg font-bold text-white mt-1">
                {(churnData.evaluation.f1Score * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">ROC-AUC</span>
              <div className="text-lg font-bold text-emerald-400 mt-1">
                {(churnData.evaluation.rocAuc * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Feature Importance & At-Risk Accounts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h4 className="text-sm font-bold text-white mb-1">Feature Importance Coefficients</h4>
              <p className="text-xs text-slate-400 mb-4">Relative weight in logistic churn model</p>
              <div className="space-y-3">
                {churnData.featureImportance.map((f) => (
                  <div key={f.feature}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{f.feature}</span>
                      <span className="text-indigo-400 font-mono font-bold">{(f.importance * 100).toFixed(0)}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div className="bg-indigo-500 h-2 rounded-full" style={{ width: `${f.importance * 100}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white">Accounts Ranked by Churn Risk</h4>
                <p className="text-xs text-slate-400">Immediate proactive intervention candidates</p>
              </div>
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800/80 text-slate-300 uppercase tracking-wider text-[10px] sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Customer Name</th>
                      <th className="px-4 py-2.5">Churn Probability</th>
                      <th className="px-4 py-2.5">Risk Tier</th>
                      <th className="px-4 py-2.5">Primary Risk Driver</th>
                      <th className="px-4 py-2.5">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                    {churnData.customers.map((c) => (
                      <tr key={c.customerId} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-2.5 font-semibold text-white font-sans">{c.customerName}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-bold ${
                                c.churnProbability >= 65
                                  ? 'text-rose-400'
                                  : c.churnProbability >= 35
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {c.churnProbability}%
                            </span>
                            <div className="w-16 bg-slate-800 rounded-full h-1.5 hidden sm:block">
                              <div
                                className={`h-1.5 rounded-full ${
                                  c.churnProbability >= 65
                                    ? 'bg-rose-500'
                                    : c.churnProbability >= 35
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${c.churnProbability}%` }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                              c.riskTier === 'High Risk'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                                : c.riskTier === 'Medium Risk'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            }`}
                          >
                            {c.riskTier}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300 font-sans text-[11px]">{c.primaryRiskFactor}</td>
                        <td className="px-4 py-2.5 text-emerald-400 font-bold">${c.totalSpent.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
