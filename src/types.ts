export type UserRole = 'admin' | 'analyst' | 'viewer';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ColumnProfile {
  name: string;
  type: 'number' | 'string' | 'date' | 'boolean';
  nullCount: number;
  nullPercentage: number;
  uniqueCount: number;
  min?: number | string;
  max?: number | string;
  mean?: number;
  median?: number;
  stdDev?: number;
  topCategories?: { value: string; count: number }[];
}

export interface DatasetProfile {
  id: string;
  name: string;
  rowCount: number;
  columnCount: number;
  isDemo?: boolean;
  uploadedAt: string;
  fileSizeKb: number;
  columns: ColumnProfile[];
}

export interface DatasetRecord {
  id: string;
  [key: string]: any;
}

export interface CleaningOptions {
  removeDuplicates?: boolean;
  imputeStrategy?: 'mean' | 'median' | 'mode' | 'none';
  imputeColumns?: string[];
  dropNullThreshold?: number; // e.g. drop rows with >50% nulls
  removeOutliers?: boolean;
  outlierColumns?: string[];
}

export interface CleaningReport {
  originalRowCount: number;
  cleanedRowCount: number;
  duplicatesRemoved: number;
  missingValuesImputed: number;
  outliersAdjusted: number;
  timestamp: string;
}

export interface KPISummary {
  totalRevenue: number;
  revenueGrowth: number;
  totalOrders: number;
  ordersGrowth: number;
  averageOrderValue: number;
  aovGrowth: number;
  activeCustomers: number;
  churnRate: number;
  anomalyCount: number;
}

// Machine Learning Types
export interface AnomalyItem {
  id: string;
  date: string;
  actualValue: number;
  expectedValue: number;
  anomalyScore: number; // 0 - 1
  severity: 'Critical' | 'Warning' | 'Normal';
  metric: string;
  reason: string;
}

export interface AnomalyDetectionResult {
  metric: string;
  method: 'isolation_forest' | 'robust_z_score';
  totalPoints: number;
  anomalyCount: number;
  anomalyPercentage: number;
  threshold: number;
  items: AnomalyItem[];
}

export interface ForecastPoint {
  date: string;
  actual?: number;
  forecast?: number;
  lowerBound?: number;
  upperBound?: number;
  isHistorical: boolean;
}

export interface ForecastingResult {
  metric: string;
  horizonDays: number;
  method: 'exponential_smoothing' | 'polynomial_regression';
  metrics: {
    mae: number;
    rmse: number;
    mape: number;
    r2: number;
  };
  points: ForecastPoint[];
}

export interface RFMSegment {
  segment: 'Champions' | 'Loyal' | 'Potential Loyalists' | 'At Risk' | 'Hibernating' | 'Lost';
  customerCount: number;
  percentage: number;
  avgRecencyDays: number;
  avgFrequency: number;
  avgMonetary: number;
  totalRevenue: number;
  description: string;
  recommendation: string;
}

export interface CustomerRFM {
  customerId: string;
  customerName: string;
  recency: number;
  frequency: number;
  monetary: number;
  rScore: number;
  fScore: number;
  mScore: number;
  rfmScore: string;
  segment: RFMSegment['segment'];
}

export interface RFMResult {
  totalCustomers: number;
  segments: RFMSegment[];
  topCustomers: CustomerRFM[];
}

export interface ChurnPredictionItem {
  customerId: string;
  customerName: string;
  churnProbability: number; // 0 - 100%
  riskTier: 'High Risk' | 'Medium Risk' | 'Low Risk';
  tenureMonths: number;
  recentActivityDays: number;
  ordersCount: number;
  totalSpent: number;
  primaryRiskFactor: string;
}

export interface ChurnEvaluationMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
}

export interface ChurnPredictionResult {
  totalAnalyzed: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  evaluation: ChurnEvaluationMetrics;
  featureImportance: { feature: string; importance: number }[];
  customers: ChurnPredictionItem[];
}

export interface AIAnalystQueryRequest {
  datasetId: string;
  question: string;
  timeContext?: string;
  focusMetric?: string;
}

export interface AIAnalystResponse {
  answer: string;
  verifiedFacts: {
    metric: string;
    verifiedValue: string;
    source: string;
  }[];
  suggestedFollowUps: string[];
  groundingStatus: 'VERIFIED_DATABASE_GROUNDED' | 'INSUFFICIENT_DATA';
  executedMetricsSummary: Record<string, any>;
  timestamp: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userEmail: string;
  action: string;
  resource: string;
  ipAddress: string;
  status: 'SUCCESS' | 'WARNING' | 'FAILED';
  details?: string;
}

// Convenience Type Aliases
export type AnomalyResult = AnomalyDetectionResult;
export type ChurnResult = ChurnPredictionResult;
export type AIQueryResponse = AIAnalystResponse;
export type AuditLog = AuditLogEntry;
