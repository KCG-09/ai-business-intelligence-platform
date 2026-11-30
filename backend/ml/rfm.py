import pandas as pd
import numpy as np
from typing import List, Dict, Any
import datetime

def calculate_rfm_segments(records: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Computes customer Recency, Frequency, and Monetary scores and clusters them into
    Champions, Loyal, Potential Loyalists, At Risk, Hibernating, and Lost.
    """
    df = pd.DataFrame(records)
    if df.empty:
        return {"totalCustomers": 0, "segments": [], "topCustomers": []}

    cust_col = "customerId" if "customerId" in df.columns else "customer" if "customer" in df.columns else "customerName"
    date_col = "orderDate" if "orderDate" in df.columns else "date"
    rev_col = "revenue" if "revenue" in df.columns else "amount"

    if cust_col not in df.columns or rev_col not in df.columns:
        return {"totalCustomers": 0, "segments": [], "topCustomers": []}

    df[rev_col] = pd.to_numeric(df[rev_col], errors="coerce").fillna(0)
    df["dt"] = pd.to_datetime(df[date_col], errors="coerce").fillna(pd.Timestamp("2025-01-01"))
    max_date = df["dt"].max()

    grouped = df.groupby(cust_col).agg(
        last_date=("dt", "max"),
        frequency=(rev_col, "count"),
        monetary=(rev_col, "sum"),
        customerName=("customerName", "first") if "customerName" in df.columns else (cust_col, "first")
    ).reset_index()

    grouped["recency"] = (max_date - grouped["last_date"]).dt.days.clip(lower=0)

    # Quantile rankings
    def get_quintile(series, reverse=False):
        try:
            ranks = pd.qcut(series.rank(method="first"), 5, labels=[1, 2, 3, 4, 5])
            if reverse:
                return 6 - ranks.astype(int)
            return ranks.astype(int)
        except Exception:
            return np.ones(len(series), dtype=int) * 3

    grouped["r_score"] = get_quintile(grouped["recency"], reverse=True)
    grouped["f_score"] = get_quintile(grouped["frequency"], reverse=False)
    grouped["m_score"] = get_quintile(grouped["monetary"], reverse=False)

    customers = []
    for _, row in grouped.iterrows():
        r, f, m = int(row["r_score"]), int(row["f_score"]), int(row["m_score"])

        if r >= 4 and f >= 4 and m >= 4:
            seg = "Champions"
        elif r >= 3 and f >= 3:
            seg = "Loyal"
        elif r >= 4 and f <= 2:
            seg = "Potential Loyalists"
        elif r <= 2 and f >= 3 and m >= 3:
            seg = "At Risk"
        elif r <= 2 and f <= 2 and m <= 2:
            seg = "Lost"
        else:
            seg = "Hibernating"

        customers.append({
            "customerId": str(row[cust_col]),
            "customerName": str(row["customerName"]),
            "recency": int(row["recency"]),
            "frequency": int(row["frequency"]),
            "monetary": int(round(row["monetary"])),
            "rScore": r,
            "fScore": f,
            "mScore": m,
            "rfmScore": f"{r}{f}{m}",
            "segment": seg
        })

    segment_defs = [
        {"segment": "Champions", "desc": "Bought recently, buy often, and spend the most.", "rec": "VIP rewards and early access."},
        {"segment": "Loyal", "desc": "Consistent spenders with steady quarterly engagement.", "rec": "Upsell premium tiers and analytics add-ons."},
        {"segment": "Potential Loyalists", "desc": "Recent buyers with high spend capacity.", "rec": "Onboarding assistance and adoption milestones."},
        {"segment": "At Risk", "desc": "High past spenders who have become inactive.", "rec": "Executive outreach and targeted renewal promotions."},
        {"segment": "Hibernating", "desc": "Low frequency, modest spend, last active months ago.", "rec": "Automated re-engagement campaigns with discounts."},
        {"segment": "Lost", "desc": "Lowest recency, frequency, and lifetime monetary value.", "rec": "Review exit churn reasons; minimal outreach cost."}
    ]

    segments = []
    total_cust = len(customers)
    for s_def in segment_defs:
        s_name = s_def["segment"]
        matching = [c for c in customers if c["segment"] == s_name]
        cnt = len(matching)
        tot_rev = sum(c["monetary"] for c in matching)
        avg_rec = round(sum(c["recency"] for c in matching) / cnt) if cnt > 0 else 0
        avg_freq = round(sum(c["frequency"] for c in matching) / cnt, 1) if cnt > 0 else 0.0
        avg_mon = round(tot_rev / cnt) if cnt > 0 else 0

        segments.append({
            "segment": s_name,
            "customerCount": cnt,
            "percentage": round((cnt / max(total_cust, 1)) * 100, 1),
            "avgRecencyDays": avg_rec,
            "avgFrequency": avg_freq,
            "avgMonetary": avg_mon,
            "totalRevenue": tot_rev,
            "description": s_def["desc"],
            "recommendation": s_def["rec"]
        })

    customers.sort(key=lambda x: x["monetary"], reverse=True)

    return {
        "totalCustomers": total_cust,
        "segments": segments,
        "topCustomers": customers[:15]
    }
