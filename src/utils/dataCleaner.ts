import { DatasetRecord, CleaningOptions, CleaningReport } from '../types';

export function cleanDataset(
  records: DatasetRecord[],
  options: CleaningOptions = {}
): { cleaned: DatasetRecord[]; report: CleaningReport } {
  const originalRowCount = records.length;
  let duplicatesRemoved = 0;
  let missingValuesImputed = 0;
  let outliersAdjusted = 0;

  let current = [...records];

  // 1. Remove duplicate records
  if (options.removeDuplicates) {
    const seen = new Set<string>();
    const deduplicated: DatasetRecord[] = [];

    current.forEach((row) => {
      // Create signature excluding row id
      const { id, ...rest } = row;
      const signature = JSON.stringify(rest);
      if (!seen.has(signature)) {
        seen.add(signature);
        deduplicated.push(row);
      } else {
        duplicatesRemoved++;
      }
    });
    current = deduplicated;
  }

  // 2. Impute missing values
  if (options.imputeStrategy && options.imputeStrategy !== 'none') {
    const numericCols = options.imputeColumns || ['revenue', 'profit', 'units', 'cost'];

    numericCols.forEach((col) => {
      const validNums = current
        .map((r) => Number(r[col]))
        .filter((n) => !isNaN(n) && n !== null && n !== undefined);

      if (validNums.length > 0) {
        let fillValue = 0;
        if (options.imputeStrategy === 'mean') {
          fillValue = Math.round(validNums.reduce((a, b) => a + b, 0) / validNums.length);
        } else if (options.imputeStrategy === 'median') {
          const sorted = [...validNums].sort((a, b) => a - b);
          fillValue = sorted[Math.floor(sorted.length / 2)];
        } else {
          fillValue = validNums[0];
        }

        current = current.map((row) => {
          const val = row[col];
          if (val === null || val === undefined || val === '' || isNaN(Number(val))) {
            missingValuesImputed++;
            return { ...row, [col]: fillValue };
          }
          return row;
        });
      }
    });
  }

  // 3. Outlier handling (Cap / Winsorize at 3 * IQR bounds)
  if (options.removeOutliers) {
    const targetCols = options.outlierColumns || ['revenue', 'profit'];

    targetCols.forEach((col) => {
      const nums = current.map((r) => Number(r[col])).filter((n) => !isNaN(n)).sort((a, b) => a - b);
      if (nums.length >= 10) {
        const q1 = nums[Math.floor(nums.length * 0.25)];
        const q3 = nums[Math.floor(nums.length * 0.75)];
        const iqr = q3 - q1;
        const lower = q1 - 2.5 * iqr;
        const upper = q3 + 2.5 * iqr;

        current = current.map((row) => {
          const val = Number(row[col]);
          if (!isNaN(val)) {
            if (val > upper) {
              outliersAdjusted++;
              return { ...row, [col]: Math.round(upper) };
            }
            if (val < lower) {
              outliersAdjusted++;
              return { ...row, [col]: Math.round(lower) };
            }
          }
          return row;
        });
      }
    });
  }

  return {
    cleaned: current,
    report: {
      originalRowCount,
      cleanedRowCount: current.length,
      duplicatesRemoved,
      missingValuesImputed,
      outliersAdjusted,
      timestamp: new Date().toISOString(),
    },
  };
}
