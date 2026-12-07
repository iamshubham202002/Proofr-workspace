import React, { useState } from 'react';
import { CheckCircle2, DollarSign, Search, ShieldCheck, X } from 'lucide-react';
import { EmailVerificationReport, RankedMatch } from '../../shared/types';
import { verifyFounderEmailDomain } from '../api';

interface EmailLabModalProps {
  open: boolean;
  matches: RankedMatch[];
  onClose: () => void;
}

export const EmailLabModal: React.FC<EmailLabModalProps> = ({ open, matches, onClose }) => {
  const [founderName, setFounderName] = useState(matches[0]?.founder.name || 'Dr. Pratyush Kumar');
  const [domain, setDomain] = useState(matches[0]?.founder.emailDomain || 'sarvam.ai');
  const [report, setReport] = useState<EmailVerificationReport | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const runCheck = async (name = founderName, dom = domain) => {
    setLoading(true);
    try {
      const res = await verifyFounderEmailDomain(name, dom);
      setReport(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Founder Email-Finding & Cost Lab
            </div>
            <h3 className="mt-1 font-serif-display text-2xl text-stone-900">
              Live Pattern Permutation + DNS MX Verification
            </h3>
            <p className="text-xs text-stone-600">
              Demonstrates how we discover and verify founder emails at near-zero cost without paying expensive data-broker APIs upfront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Quick presets from DB */}
          <div className="flex flex-wrap gap-1.5">
            {matches.slice(0, 6).map((m) => (
              <button
                key={m.founder.id}
                type="button"
                onClick={() => {
                  setFounderName(m.founder.name);
                  setDomain(m.founder.emailDomain);
                  runCheck(m.founder.name, m.founder.emailDomain);
                }}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-stone-900 hover:bg-white"
              >
                {m.founder.name} ({m.founder.emailDomain})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={founderName}
              onChange={(e) => setFounderName(e.target.value)}
              placeholder="Founder Full Name"
              className="rounded-xl border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
            />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="startup-domain.com"
              className="rounded-xl border border-stone-200 px-3 py-2 font-mono-code text-sm focus:border-stone-900 focus:outline-none"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => runCheck()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? 'Querying DNS...' : 'Run Live DNS MX Check'}
            </button>
          </div>

          {report && (
            <div className="space-y-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <CheckCircle2
                    className={`h-4 w-4 ${report.mxFound ? 'text-emerald-600' : 'text-amber-600'}`}
                  />
                  <span>
                    Domain: <span className="font-mono-code">{report.domain}</span> · Provider:{' '}
                    {report.mailProvider} · SPF: {report.spfPresent ? 'Yes' : 'No'}
                  </span>
                </div>
                <span className="rounded-full bg-stone-900 px-2.5 py-0.5 font-mono-code text-xs text-white">
                  Top pick: {report.recommendedCandidate}
                </span>
              </div>

              {report.mxRecords.length > 0 && (
                <div className="rounded-lg border border-stone-200 bg-white p-2.5 font-mono-code text-[11px] text-stone-600">
                  {report.mxRecords.slice(0, 3).map((mx) => (
                    <div key={mx.exchange}>
                      MX {mx.priority} → {mx.exchange}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                {report.candidates.map((c) => (
                  <div
                    key={c.candidate}
                    className="flex flex-col justify-between gap-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="font-mono-code font-semibold text-stone-900">{c.candidate}</span>
                      <span className="ml-2 text-stone-500">{c.rationale}</span>
                    </div>
                    <span
                      className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        c.likelihood === 'High'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.likelihood === 'Medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {c.likelihood} ({c.pattern})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cost per 1,000 founders comparison */}
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600">
              <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
              Cost Benchmark per 1,000 Founders
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="font-semibold text-emerald-950">1. DIY Frugal Stack (Ours)</div>
                <div className="mt-0.5 font-mono-code text-sm font-bold text-emerald-800">~$0 – $1.50</div>
                <p className="mt-1 text-[11px] text-emerald-900/80">
                  Public site/GitHub commit email check + Node DNS MX/SPF + selective SMTP RCPT TO on a clean VPS.
                </p>
              </div>
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="font-semibold text-stone-900">2. Hybrid Waterfall</div>
                <div className="mt-0.5 font-mono-code text-sm font-bold text-stone-800">~$8 – $18</div>
                <p className="mt-1 text-[11px] text-stone-600">
                  Free DNS MX pre-filter + pattern guess, calling MillionVerifier / ZeroBounce only for catch-all or ambiguous domains.
                </p>
              </div>
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="font-semibold text-stone-900">3. Commercial API Only</div>
                <div className="mt-0.5 font-mono-code text-sm font-bold text-stone-800">$35 – $90+</div>
                <p className="mt-1 text-[11px] text-stone-600">
                  Direct Apollo / Hunter / Clearbit per-credit enrichment without local DNS pre-filtering.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
