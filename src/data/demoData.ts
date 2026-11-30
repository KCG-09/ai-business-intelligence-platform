import { DatasetRecord, DatasetProfile } from '../types';

export const DEMO_DATASET_ID = 'demo-enterprise-bi-2025';
export const DEMO_DATASET_NAME = 'Global Enterprise SaaS & Commerce 2025 (Demo)';

// Generate realistic data points
function generateDemoRecords(): DatasetRecord[] {
  const regions = ['North America', 'EMEA', 'Asia Pacific', 'Latin America'];
  const categories = ['Cloud Subscription', 'Enterprise License', 'Managed Services', 'AI Analytics Add-on'];
  const customerBase = [
    { id: 'CUST-101', name: 'Apex Dynamics', tenure: 34, tickets: 1 },
    { id: 'CUST-102', name: 'Starlight Media', tenure: 12, tickets: 7 },
    { id: 'CUST-103', name: 'Horizon FinTech', tenure: 48, tickets: 0 },
    { id: 'CUST-104', name: 'Nexus BioHealth', tenure: 8, tickets: 5 },
    { id: 'CUST-105', name: 'Vanguard Logistics', tenure: 22, tickets: 2 },
    { id: 'CUST-106', name: 'Quantum Cloud Inc', tenure: 19, tickets: 1 },
    { id: 'CUST-107', name: 'Beacon Retailers', tenure: 5, tickets: 6 },
    { id: 'CUST-108', name: 'Crestview Capital', tenure: 40, tickets: 0 },
    { id: 'CUST-109', name: 'Astra Automations', tenure: 15, tickets: 3 },
    { id: 'CUST-110', name: 'Symphony Software', tenure: 28, tickets: 2 },
    { id: 'CUST-111', name: 'Zenith Health Systems', tenure: 36, tickets: 1 },
    { id: 'CUST-112', name: 'Pinnacle Aerospace', tenure: 42, tickets: 0 },
    { id: 'CUST-113', name: 'Solstice Brands', tenure: 6, tickets: 8 },
    { id: 'CUST-114', name: 'Veritas Analytics', tenure: 16, tickets: 2 },
    { id: 'CUST-115', name: 'Cobalt Cyber Labs', tenure: 21, tickets: 1 },
    { id: 'CUST-116', name: 'Evergreen Energies', tenure: 30, tickets: 0 },
    { id: 'CUST-117', name: 'Terra Minerals', tenure: 9, tickets: 4 },
    { id: 'CUST-118', name: 'Silverline Media', tenure: 14, tickets: 3 },
    { id: 'CUST-119', name: 'Ironclad Systems', tenure: 38, tickets: 1 },
    { id: 'CUST-120', name: 'Alpha Robotics', tenure: 11, tickets: 5 },
  ];

  const records: DatasetRecord[] = [];
  let orderNum = 1001;

  // Generate records over past 360 days
  const baseDate = new Date('2024-09-01T00:00:00Z');

  for (let i = 0; i < 480; i++) {
    const dayOffset = Math.floor((i / 480) * 365);
    const orderDate = new Date(baseDate.getTime() + dayOffset * 86400000);
    const dateStr = orderDate.toISOString().split('T')[0];

    const customer = customerBase[i % customerBase.length];
    const region = regions[(i + Math.floor(i / 15)) % regions.length];
    const category = categories[(i + Math.floor(i / 8)) % categories.length];

    // Baseline revenue with upward trend + weekday seasonality
    const trendMultiplier = 1 + (dayOffset / 365) * 0.45;
    const dayOfWeek = orderDate.getUTCDay();
    const weekdayBoost = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.75 : 1.15;
    
    // Controlled outliers/anomalies for ML test cases
    let anomalyBoost = 1.0;
    if (i === 112) anomalyBoost = 4.5; // intentional anomaly in Q4
    if (i === 245) anomalyBoost = 0.15; // intentional severe dip in Q1
    if (i === 388) anomalyBoost = 3.8; // intentional spike in Q2

    let baseAmount = (category === 'Enterprise License' ? 4200 : category === 'Cloud Subscription' ? 1800 : category === 'Managed Services' ? 2900 : 1200);
    const variance = ((i * 37) % 600) - 300;
    const revenue = Math.round((baseAmount + variance) * trendMultiplier * weekdayBoost * anomalyBoost);
    const discount = (i % 7 === 0) ? 0.15 : (i % 11 === 0) ? 0.1 : 0.0;
    const cost = Math.round(revenue * (0.35 + ((i % 10) * 0.02)));
    const profit = Math.round(revenue * (1 - discount) - cost);

    // Churn indicators: high support tickets + low tenure + high discount reliance
    const isChurnRisk = (customer.tickets >= 5 || (customer.tenure < 10 && dayOffset > 250 && i % 3 === 0));

    records.push({
      id: `ORD-${orderNum++}`,
      orderDate: dateStr,
      customerId: customer.id,
      customerName: customer.name,
      region,
      category,
      revenue,
      discount,
      cost,
      profit,
      units: (category === 'AI Analytics Add-on' ? 5 + (i % 8) : 1 + (i % 3)),
      customerTenureMonths: customer.tenure,
      supportTickets: customer.tickets,
      churned: isChurnRisk ? 1 : 0,
      satisfactionScore: isChurnRisk ? 2.4 : 4.6 + ((i % 5) * 0.08),
    });
  }

  return records;
}

export const INITIAL_DEMO_RECORDS: DatasetRecord[] = generateDemoRecords();

export function calculateDatasetProfile(id: string, name: string, records: DatasetRecord[], isDemo = false): DatasetProfile {
  if (records.length === 0) {
    return {
      id,
      name,
      rowCount: 0,
      columnCount: 0,
      isDemo,
      uploadedAt: new Date().toISOString(),
      fileSizeKb: 0,
      columns: [],
    };
  }

  const keys = Object.keys(records[0]);
  const columns = keys.map((key) => {
    let nullCount = 0;
    const values: any[] = [];
    const categoryFreq: Record<string, number> = {};

    records.forEach((row) => {
      const val = row[key];
      if (val === null || val === undefined || val === '') {
        nullCount++;
      } else {
        values.push(val);
        const strVal = String(val);
        categoryFreq[strVal] = (categoryFreq[strVal] || 0) + 1;
      }
    });

    const nullPercentage = Number(((nullCount / records.length) * 100).toFixed(2));
    const uniqueCount = Object.keys(categoryFreq).length;

    // Detect column type
    let colType: 'number' | 'string' | 'date' | 'boolean' = 'string';
    const firstNonNull = values[0];
    if (typeof firstNonNull === 'number') {
      colType = 'number';
    } else if (typeof firstNonNull === 'boolean') {
      colType = 'boolean';
    } else if (typeof firstNonNull === 'string' && !isNaN(Date.parse(firstNonNull)) && (firstNonNull.includes('-') || firstNonNull.includes('/'))) {
      colType = 'date';
    }

    const colProfile: any = {
      name: key,
      type: colType,
      nullCount,
      nullPercentage,
      uniqueCount,
    };

    if (colType === 'number' && values.length > 0) {
      const nums = values.map(Number).filter((n) => !isNaN(n)).sort((a, b) => a - b);
      if (nums.length > 0) {
        const sum = nums.reduce((acc, curr) => acc + curr, 0);
        const mean = sum / nums.length;
        const min = nums[0];
        const max = nums[nums.length - 1];
        const median = nums[Math.floor(nums.length / 2)];
        const variance = nums.reduce((acc, curr) => acc + Math.pow(curr - mean, 2), 0) / nums.length;
        const stdDev = Math.sqrt(variance);

        colProfile.min = Number(min.toFixed(2));
        colProfile.max = Number(max.toFixed(2));
        colProfile.mean = Number(mean.toFixed(2));
        colProfile.median = Number(median.toFixed(2));
        colProfile.stdDev = Number(stdDev.toFixed(2));
      }
    } else if (colType === 'date' && values.length > 0) {
  const dates = values
    .map((d) => new Date(d))
    .filter((date) => !isNaN(date.getTime()))
    .map((date) => date.toISOString().split('T')[0])
    .sort();

  if (dates.length > 0) {
    colProfile.min = dates[0];
    colProfile.max = dates[dates.length - 1];
  }
}

    if (uniqueCount <= 12) {
      colProfile.topCategories = Object.entries(categoryFreq)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);
    }

    return colProfile;
  });

  const estimatedBytes = JSON.stringify(records).length;

  return {
    id,
    name,
    rowCount: records.length,
    columnCount: keys.length,
    isDemo,
    uploadedAt: new Date().toISOString(),
    fileSizeKb: Math.round(estimatedBytes / 1024),
    columns,
  };
}

export const INITIAL_DEMO_PROFILE: DatasetProfile = calculateDatasetProfile(
  DEMO_DATASET_ID,
  DEMO_DATASET_NAME,
  INITIAL_DEMO_RECORDS,
  true
);
