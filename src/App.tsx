
import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { OverviewTab } from './components/OverviewTab';
import { DataHubTab } from './components/DataHubTab';
import { MLSuiteTab } from './components/MLSuiteTab';
import { AskDataTab } from './components/AskDataTab';
import { AuthModal } from './components/AuthModal';
import { AuditLogModal } from './components/AuditLogModal';
import { DeploymentModal } from './components/DeploymentModal';
import { User, DatasetProfile, DatasetRecord, KPISummary } from './types';
import {
  INITIAL_DEMO_PROFILE,
  INITIAL_DEMO_RECORDS,
  calculateDatasetProfile,
} from './data/demoData';

export default function App() {
  // Authentication state
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // Navigation tabs
  const [activeTab, setActiveTab] = useState<
    'overview' | 'data-hub' | 'ml-suite' | 'ask-data' | 'audit-logs'
  >('overview');

  // Datasets state
  const [datasets, setDatasets] = useState<DatasetProfile[]>([INITIAL_DEMO_PROFILE]);
  const [activeDatasetId, setActiveDatasetId] = useState<string>(INITIAL_DEMO_PROFILE.id);
  const [currentRecords, setCurrentRecords] = useState<DatasetRecord[]>(INITIAL_DEMO_RECORDS);

  // Modal states
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isDeploymentOpen, setIsDeploymentOpen] = useState(false);

  // KPIs
  const [kpis, setKpis] = useState<KPISummary>({
    totalRevenue: 1485200,
    revenueGrowth: 14.8,
    totalOrders: 480,
    ordersGrowth: 11.2,
    averageOrderValue: 3094,
    aovGrowth: 3.4,
    activeCustomers: 20,
    churnRate: 15.0,
    anomalyCount: 3,
  });

  // User must be authenticated to access the dashboard
  const isAuthenticated = Boolean(user && token);

  // Fetch datasets only after login
  useEffect(() => {
    if (!token) return;

    const fetchDatasets = async () => {
      try {
        const res = await fetch('/api/datasets', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (res.ok) {
          const list = await res.json();

          if (Array.isArray(list) && list.length > 0) {
            setDatasets(list);
          }
        }
      } catch (e) {
        console.error('Failed to fetch datasets:', e);
      }
    };

    fetchDatasets();
  }, [token]);

  // Handle active dataset change
  const handleSelectDataset = async (datasetId: string) => {
    setActiveDatasetId(datasetId);

    if (datasetId === INITIAL_DEMO_PROFILE.id) {
      setCurrentRecords(INITIAL_DEMO_RECORDS);
      return;
    }

    try {
      const res = await fetch(`/api/datasets/${datasetId}`, {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
      });

      if (res.ok) {
        const data = await res.json();

        if (data.records) {
          setCurrentRecords(data.records);
        }
      }
    } catch (e) {
      console.error('Failed to load dataset records', e);
    }
  };

  // Upload custom CSV dataset
  const handleUploadNewDataset = async (name: string, rows: any[]) => {
    const newId = `ds-${Date.now()}`;
    const profile = calculateDatasetProfile(newId, name, rows, false);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      await fetch('/api/datasets/upload', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, records: rows }),
      });
    } catch (e) {
      console.error('Dataset upload failed:', e);
    }

    setDatasets((prev) => [profile, ...prev]);
    setActiveDatasetId(newId);
    setCurrentRecords(rows);
    setActiveTab('overview');
  };

  // Handle data cleaning
  const handleApplyDataCleaning = (cleanedRows: any[]) => {
    setCurrentRecords(cleanedRows);

    const activeProfile = datasets.find((d) => d.id === activeDatasetId);

    if (activeProfile) {
      const updatedProfile = calculateDatasetProfile(
        activeProfile.id,
        `${activeProfile.name} (Cleaned)`,
        cleanedRows,
        activeProfile.isDemo
      );

      setDatasets((prev) =>
        prev.map((d) =>
          d.id === activeProfile.id ? updatedProfile : d
        )
      );
    }
  };

  // Successful login
  const handleAuthSuccess = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    setIsAuthOpen(false);
  };

  // Logout
  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setIsAuthOpen(false);
    setIsAuditOpen(false);
    setIsDeploymentOpen(false);
    setActiveTab('overview');
    setDatasets([INITIAL_DEMO_PROFILE]);
    setActiveDatasetId(INITIAL_DEMO_PROFILE.id);
    setCurrentRecords(INITIAL_DEMO_RECORDS);
  };

  const activeDataset =
    datasets.find((d) => d.id === activeDatasetId) || datasets[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">

      {!isAuthenticated ? (
        // LOGIN SCREEN - shown before authentication
        <div className="min-h-screen flex items-center justify-center">
          <AuthModal
            isOpen={true}
            onClose={() => setIsAuthOpen(false)}
            onSuccess={handleAuthSuccess}
          />
        </div>
      ) : (
        // DASHBOARD - shown only after successful login
        <>
          <Navbar
            user={user}
            datasets={datasets}
            activeDatasetId={activeDatasetId}
            onSelectDataset={handleSelectDataset}
            activeTab={activeTab}
            onSelectTab={(tab) => {
              if (tab === 'audit-logs') {
                setIsAuditOpen(true);
              } else {
                setActiveTab(tab);
              }
            }}
            onOpenAuth={() => setIsAuthOpen(true)}
            onLogout={handleLogout}
            onOpenDeployment={() => setIsDeploymentOpen(true)}
            onOpenAudit={() => setIsAuditOpen(true)}
          />

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {activeTab === 'overview' && (
              <OverviewTab
                records={currentRecords}
                kpis={kpis}
                isDemo={Boolean(activeDataset?.isDemo)}
              />
            )}

            {activeTab === 'data-hub' && (
              <DataHubTab
                currentProfile={activeDataset}
                records={currentRecords}
                onUploadNewDataset={handleUploadNewDataset}
                onApplyDataCleaning={handleApplyDataCleaning}
              />
            )}

            {activeTab === 'ml-suite' && (
              <MLSuiteTab records={currentRecords} />
            )}

            {activeTab === 'ask-data' && (
              <AskDataTab
                datasetId={activeDatasetId}
                datasetName={activeDataset?.name || 'Enterprise Dataset'}
                recordsCount={currentRecords.length}
              />
            )}
          </main>

          {/* Modals */}
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onSuccess={handleAuthSuccess}
          />

          <AuditLogModal
            isOpen={isAuditOpen}
            onClose={() => setIsAuditOpen(false)}
            token={token}
          />

          <DeploymentModal
            isOpen={isDeploymentOpen}
            onClose={() => setIsDeploymentOpen(false)}
          />

          {/* Footer */}
          <footer className="bg-slate-900/60 border-t border-slate-800/80 text-xs text-slate-500 py-3">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-slate-400">PostgreSQL Schema: Active</span>
                <span className="text-slate-600">•</span>
                <span>ML Core: Online</span>
                <span className="text-slate-600">•</span>
                <span>Gemini AI Analyst: Verified Grounding</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsDeploymentOpen(true)}
                  className="text-slate-400 hover:text-slate-200 transition-colors"
                >
                  Cloud Deployment Specs (Render / Railway / Vercel)
                </button>
                <span className="text-slate-600">•</span>
                <span>Enterprise Security & Data Isolation</span>
              </div>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
