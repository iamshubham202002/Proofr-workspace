import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Filter,
  GraduationCap,
  Mail,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { RankedMatch, StartupSector, StartupStage } from '../../shared/types';

interface PeopleRankScreenProps {
  matches: RankedMatch[];
  onInspectProfile: (founderId: string) => void;
  onDraftEmail: (founderId: string) => void;
}

export const PeopleRankScreen: React.FC<PeopleRankScreenProps> = ({
  matches,
  onInspectProfile,
  onDraftEmail,
}) => {
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [onlySharedBg, setOnlySharedBg] = useState(false);
  const [selectedFounderId, setSelectedFounderId] = useState('');

  useEffect(() => {
    if (!selectedFounderId && matches[0]) setSelectedFounderId(matches[0].founder.id);
  }, [matches, selectedFounderId]);

  const cities = useMemo(
    () => Array.from(new Set(matches.map((m) => m.startup.city))).sort(),
    [matches],
  );
  const sectors = useMemo(
    () => Array.from(new Set(matches.map((m) => m.startup.sector))).sort(),
    [matches],
  );
  const stages = useMemo(
    () => Array.from(new Set(matches.map((m) => m.startup.stage))),
    [matches],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (cityFilter !== 'ALL' && m.startup.city !== cityFilter) return false;
      if (sectorFilter !== 'ALL' && m.startup.sector !== (sectorFilter as StartupSector)) return false;
      if (stageFilter !== 'ALL' && m.startup.stage !== (stageFilter as StartupStage)) return false;
      if (
        onlySharedBg &&
        m.sharedFacts.education.length === 0 &&
        m.sharedFacts.companies.length === 0
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.founder.name,
        m.founder.role,
        m.startup.name,
        m.startup.sector,
        m.startup.tagline,
        m.headlineReason,
        ...m.founder.education.map((e) => e.institution),
        ...m.founder.pastCompanies,
        ...m.startup.techStack,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, query, cityFilter, sectorFilter, stageFilter, onlySharedBg]);
  const selectedMatch = matches.find((match) => match.founder.id === selectedFounderId);

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs md:flex-row md:items-end">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
            <UserCheck className="h-3.5 w-3.5" />
            Step 2 of 3 · Resume-matched people
          </div>
          <h2 className="font-serif-display text-3xl tracking-tight text-stone-900">
            Find the right people
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Ranked by shared alma mater, past companies, overlapping skills, and domain fit across{' '}
            <span className="font-semibold text-stone-900">{matches.length} founders</span> from our curated Indian startups database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Showing</div>
            <div className="text-base font-semibold text-stone-900">
              {filtered.length} / {matches.length}
            </div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Top Match</div>
            <div className="text-base font-semibold text-emerald-700">
              {matches[0]?.score ?? 0}% fit
            </div>
          </div>
          <button
            type="button"
            disabled={!selectedMatch}
            onClick={() => selectedMatch && onDraftEmail(selectedMatch.founder.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            <Mail className="h-3.5 w-3.5" />
            Write to selected person
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search founder, startup, IIT/BITS, stack (e.g. Rust, LLMs)..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-2 pr-3 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs text-stone-500">
          <Filter className="h-3.5 w-3.5" />
        </div>

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 focus:border-stone-900 focus:outline-none"
        >
          <option value="ALL">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 focus:border-stone-900 focus:outline-none"
        >
          <option value="ALL">All Sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 focus:border-stone-900 focus:outline-none"
        >
          <option value="ALL">All Stages</option>
          {stages.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlySharedBg((v) => !v)}
          className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
            onlySharedBg
              ? 'bg-stone-900 text-white'
              : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
          }`}
        >
          Warm Alumni / Ex-Co Only
        </button>
      </div>

      {/* Ranked Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
            No founders match your current filters. Try clearing one of the filters above.
          </div>
        ) : (
          filtered.map((m) => {
            const scoreBadge =
              m.score >= 70
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                : m.score >= 45
                  ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  : 'bg-stone-100 text-stone-700 ring-1 ring-stone-200';

            return (
              <div
                key={m.founder.id}
                onClick={() => setSelectedFounderId(m.founder.id)}
                className={`group cursor-pointer rounded-2xl border bg-white p-5 shadow-xs transition ${
                  selectedFounderId === m.founder.id
                    ? 'border-stone-900 ring-2 ring-stone-900/10'
                    : 'border-stone-200/90 hover:border-stone-400'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-stone-900 px-1.5 font-mono-code text-xs font-semibold text-white">
                        #{m.rank}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectProfile(m.founder.id)}
                        className="text-left text-lg font-semibold text-stone-900 hover:underline"
                      >
                        {m.founder.name}
                      </button>
                      <span className="text-sm text-stone-500">
                        {m.founder.role} at{' '}
                        <span className="font-semibold text-stone-800">{m.startup.name}</span>
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${scoreBadge}`}>
                        {m.score}% match
                      </span>
                      {selectedFounderId === m.founder.id && (
                        <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Selected
                        </span>
                      )}
                    </div>

                    {/* Why relevant box */}
                    <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 px-3.5 py-2.5">
                      <div className="flex items-start gap-2 text-xs text-stone-800">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <div>
                          <span className="font-semibold text-stone-900">Why relevant to you: </span>
                          {m.headlineReason}
                        </div>
                      </div>
                    </div>

                    {/* Metadata chips */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-1">
                        <MapPin className="h-3 w-3 text-stone-500" />
                        {m.startup.city}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-1">
                        <Building2 className="h-3 w-3 text-stone-500" />
                        {m.startup.sector} · {m.startup.stage}
                      </span>
                      {m.founder.education[0] && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-indigo-800">
                          <GraduationCap className="h-3 w-3" />
                          {m.founder.education.map((e) => e.institution).join(' / ')}
                        </span>
                      )}
                      {m.sharedFacts.companies.map((c) => (
                        <span
                          key={c}
                          className="rounded-md bg-amber-100/80 px-2 py-1 font-medium text-amber-900"
                        >
                          Shared: {c}
                        </span>
                      ))}
                      {m.sharedFacts.skills.slice(0, 3).map((sk) => (
                        <span
                          key={sk}
                          className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-800"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs leading-relaxed text-stone-600">
                      {m.startup.tagline} <span className="text-stone-400">·</span>{' '}
                      <span className="font-mono-code text-[11px] text-stone-500">
                        Likely pattern: {m.emailPatternGuess}
                      </span>
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-row gap-2 lg:flex-col">
                    <button
                      type="button"
                      onClick={() => onDraftEmail(m.founder.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Write Personalised Email
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectProfile(m.founder.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
                    >
                      Profile View
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
