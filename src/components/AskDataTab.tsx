import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  ShieldCheck,
  Database,
  CheckCircle2,
  HelpCircle,
  Clock,
  ArrowRight,
  BarChart2,
  FileCheck,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { AIQueryResponse, DatasetRecord } from '../types';

interface AskDataTabProps {
  datasetId: string;
  datasetName: string;
  recordsCount: number;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  verifiedFacts?: Array<{ metric: string; verifiedValue: string; source: string }>;
  suggestedFollowUps?: string[];
  timestamp: string;
}

export const AskDataTab: React.FC<AskDataTabProps> = ({ datasetId, datasetName, recordsCount }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'ai',
      text: `Hello! I am your **AI Business Intelligence Analyst**. Every answer I provide is mathematically calculated and strictly verified against your active dataset (**${datasetName}**, ${recordsCount} records) stored in PostgreSQL.\n\nAsk me any strategic question about revenue drivers, customer churn risks, statistical anomalies, or category sales performance.`,
      suggestedFollowUps: [
        'What are our top revenue-generating categories and regions?',
        'Which customer accounts are at immediate risk of churning?',
        'Are there any revenue anomalies or unexpected drops in our data?',
        'Summarize our RFM customer loyalty breakdown.',
      ],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const handleSendQuery = async (customQuery?: string) => {
    const textToSend = customQuery || query;
    if (!textToSend.trim() || loading) return;

    const userMessageId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setQuery('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/ask-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetId,
          question: textToSend,
        }),
      });

      if (!res.ok) {
        throw new Error('AI analysis service unavailable');
      }

      const data: AIQueryResponse = await res.json();

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: data.answer,
        verifiedFacts: data.verifiedFacts,
        suggestedFollowUps: data.suggestedFollowUps,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatHistory((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `ai-err-${Date.now()}`,
        sender: 'ai',
        text: `I encountered an issue verifying metrics against the database: ${err.message}. Please verify the server connection.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatHistory((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Grounding Verification Guarantee Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">Database-Grounded AI Analyst</h4>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                100% Grounded
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Zero hallucination policy: responses use certified SQL aggregation & ML outputs only.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
          <Database className="w-3.5 h-3.5 text-indigo-400" />
          <span>PostgreSQL Grounded ({recordsCount} rows)</span>
        </div>
      </div>

      {/* Main Conversation Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-[580px]">
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl p-4 text-xs ${
                  msg.sender === 'user'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 rounded-br-sm'
                    : 'bg-slate-800/90 border border-slate-700/80 text-slate-200 rounded-bl-sm'
                }`}
              >
                {/* Header info */}
                <div className="flex items-center justify-between gap-4 mb-2 pb-1 border-b border-white/10 text-[10px] opacity-75">
                  <span className="font-semibold flex items-center gap-1">
                    {msg.sender === 'user' ? 'Analyst Query' : 'Verified AI Intelligence'}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>

                {/* Body Markdown */}
                <div className="prose prose-invert prose-xs max-w-none space-y-2 leading-relaxed">
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>

                {/* Verified Facts Scorecard */}
                {msg.verifiedFacts && msg.verifiedFacts.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-700/80">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 mb-2">
                      <FileCheck className="w-3.5 h-3.5" />
                      <span>Verified Grounding Facts (From PostgreSQL):</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {msg.verifiedFacts.map((fact, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-900/90 border border-slate-700/60 rounded-lg p-2 flex flex-col justify-between"
                        >
                          <span className="text-[10px] text-slate-400">{fact.metric}</span>
                          <span className="text-xs font-bold text-white font-mono">{fact.verifiedValue}</span>
                          <span className="text-[9px] text-indigo-400 font-mono mt-1">{fact.source}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested Follow-ups */}
                {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-700/80">
                    <span className="text-[10px] font-semibold text-slate-400 block mb-2">
                      Suggested Data Inquiries:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.suggestedFollowUps.map((prompt, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendQuery(prompt)}
                          className="text-left text-[11px] bg-slate-900 hover:bg-slate-700/70 border border-slate-700 rounded-md px-2.5 py-1 text-slate-300 transition-colors flex items-center gap-1"
                        >
                          <span>{prompt}</span>
                          <ArrowRight className="w-3 h-3 text-indigo-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="bg-slate-800 border border-slate-700 rounded-2xl rounded-bl-sm p-4 text-xs text-slate-300 flex items-center gap-3">
                <div className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin"></div>
                <span>Aggregating database tables and verifying metrics with Gemini 3.8 Flash...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-slate-900/90 border-t border-slate-800 flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendQuery();
            }}
            placeholder="Ask anything about your data (e.g. 'What are our top revenue drivers and churn risks?')..."
            className="flex-1 bg-slate-800/90 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={() => handleSendQuery()}
            disabled={!query.trim() || loading}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white p-2.5 rounded-xl transition-colors shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
