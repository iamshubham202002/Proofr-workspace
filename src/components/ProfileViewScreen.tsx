import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EmailVerificationReport, RankedMatch } from '../../shared/types';
import { verifyFounderEmailDomain } from '../api';

interface ProfileViewScreenProps {
  match: RankedMatch | undefined;
  allMatchesForStartup: RankedMatch[];
  onBackToPeople: () => void;
  onSelectFounder: (founderId: string) => void;
  onDraftEmail: (founderId: string) => void;
}

export const ProfileViewScreen: React.FC<ProfileViewScreenProps> = ({
  match,
  allMatchesForStartup,
  onBackToPeople,
  onSelectFounder,
  onDraftEmail,
}) => {
  const [verification, setVerification] = useState<EmailVerificationReport | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!match) return;
    let active = true;
    setVerifying(true);
    setVerification(null);
    verifyFounderEmailDomain(match.founder.name, match.founder.emailDomain, match.founder.likelyPattern)
      .then((rep) => {
        if (active) setVerification(rep);
      })
      .catch(() => {
        if (active) setVerification(null);
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [match?.founder.id]);

  if (!match) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
        <p className="text-sm text-stone-600">Select a founder from “Find the right people” to view their full profile.</p>
        <button
          type="button"
          onClick={onBackToPeople}
          className="mt-4 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Go to Ranked People
        </button>
      </div>
    );
  }

  const { founder, startup, signals, sharedFacts } = match;

  return (
    <div className="space-y-6">
      {/* Top breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToPeople}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Ranked People
        </button>

        <button
          type="button"
          onClick={() => onDraftEmail(founder.id)}
          className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
        >
          <Mail className="h-3.5 w-3.5" />
          Review & Write Personalised Email →
        </button>
      </div>

      {/* Main dossier grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Founder bio + Experience + Overlap */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded-md bg-stone-900 px-2 py-0.5 font-mono-code text-xs font-semibold text-white">
                    Rank #{match.rank}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    {match.score}% relevance
                  </span>
                </div>
                <h2 className="font-serif-display text-3xl text-stone-900">{founder.name}</h2>
                <p className="mt-0.5 text-sm font-medium text-stone-600">
                  {founder.role} at <span className="text-stone-900">{startup.name}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-700">
                <MapPin className="h-3.5 w-3.5" />
                {founder.city}
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-stone-700">{founder.bio}</p>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-stone-800">
              <span className="font-semibold text-amber-950">Outreach angle: </span>
              {founder.whyApproachable}
            </div>

            {/* Education & Past companies */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Education
                </div>
                <ul className="space-y-1.5 text-xs text-stone-800">
                  {founder.education.map((edu, idx) => (
                    <li key={idx} className="font-medium">
                      {edu.institution}
                      {edu.degree && (
                        <span className="block text-[11px] font-normal text-stone-500">
                          {edu.degree}
                          {edu.field ? ` · ${edu.field}` : ''}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                  <Briefcase className="h-3.5 w-3.5" />
                  Past Companies & Orgs
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {founder.pastCompanies.map((comp) => (
                    <span
                      key={comp}
                      className={`rounded-md px-2 py-1 text-xs font-medium ${
                        sharedFacts.companies.includes(comp)
                          ? 'bg-amber-100 text-amber-950 ring-1 ring-amber-300'
                          : 'bg-white text-stone-700 ring-1 ring-stone-200'
                      }`}
                    >
                      {comp}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                Founder Topics & Expertise
              </div>
              <div className="flex flex-wrap gap-1.5">
                {founder.skills.map((sk) => (
                  <span
                    key={sk}
                    className={`rounded-full px-2.5 py-0.5 text-xs ${
                      sharedFacts.skills.includes(sk)
                        ? 'bg-emerald-100 font-semibold text-emerald-900'
                        : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 text-[11px] text-stone-400">
              Source attribution: {founder.publicSourceNote}
            </div>
          </div>

          {/* What you have in common */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-stone-900">
                What You Have in Common (Match Score Breakdown)
              </h3>
            </div>
            {signals.length === 0 ? (
              <p className="text-xs text-stone-500">
                Minimal direct overlap yet — add more skills or interests on Step 1, or pitch a crisp product angle.
              </p>
            ) : (
              <div className="space-y-2.5">
                {signals.map((sig, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-stone-900">{sig.label}</div>
                      <div className="text-xs text-stone-600">{sig.detail}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-stone-900 px-2.5 py-0.5 font-mono-code text-xs font-semibold text-white">
                      +{sig.points}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Startup Card + Live Email Verification */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-400">
                  <Building2 className="h-3.5 w-3.5" />
                  Startup Profile
                </div>
                <h3 className="mt-1 text-xl font-bold text-stone-900">{startup.name}</h3>
                <p className="text-xs text-stone-500">
                  {startup.sector} · {startup.stage} · Founded {startup.foundedYear} · {startup.teamSizeRange} people
                </p>
              </div>
              <a
                href={startup.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <Globe className="h-3.5 w-3.5" />
                Site
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <p className="text-xs leading-relaxed text-stone-700">{startup.description}</p>

            <div className="rounded-xl bg-stone-50 p-3.5 text-xs text-stone-700">
              <div className="mb-1 font-semibold text-stone-900">Why work at {startup.name}?</div>
              {startup.whyWorkHere}
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold text-stone-700">Tech Stack</div>
              <div className="flex flex-wrap gap-1.5">
                {startup.techStack.map((t) => (
                  <span key={t} className="rounded-md bg-stone-100 px-2 py-0.5 font-mono-code text-[11px] text-stone-700">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold text-stone-700">Typical Hiring Roles</div>
              <div className="flex flex-wrap gap-1.5">
                {startup.hiringRoles.map((r) => (
                  <span key={r} className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-900">
                    {r}
                  </span>
                ))}
              </div>
            </div>

            <div className="text-xs text-stone-500">
              <span className="font-semibold text-stone-700">Backers: </span>
              {startup.notableBackers.join(', ')}
            </div>

            {allMatchesForStartup.length > 1 && (
              <div className="border-t border-stone-200 pt-3">
                <div className="mb-1.5 text-xs font-semibold text-stone-700">
                  Other Co-Founders at {startup.name}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {allMatchesForStartup.map((other) => (
                    <button
                      key={other.founder.id}
                      type="button"
                      onClick={() => onSelectFounder(other.founder.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        other.founder.id === founder.id
                          ? 'bg-stone-900 text-white'
                          : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {other.founder.name} ({other.score}%)
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Email Pattern & Live DNS MX Check */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Email Discovery & DNS Verification
              </div>
              {verifying && <span className="text-[11px] text-stone-400">Checking DNS MX...</span>}
            </div>

            {verification ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                      verification.mxFound
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {verification.mxFound ? `MX Active (${verification.mailProvider})` : 'MX Lookup Unavailable'}
                  </span>
                  {verification.spfPresent && (
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
                      SPF Verified
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {verification.candidates.slice(0, 3).map((c) => (
                    <div
                      key={c.candidate}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono-code text-stone-900">{c.candidate}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.likelihood === 'High'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {c.likelihood}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] leading-relaxed text-stone-500">{verification.safetyNote}</p>
              </div>
            ) : (
              <p className="text-xs text-stone-500">
                Likely pattern: <span className="font-mono-code">{match.emailPatternGuess}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
