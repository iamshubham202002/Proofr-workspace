import React, { useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  GraduationCap,
  MapPin,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { StartupStage, UserProfile } from '../../shared/types';
import { SamplePersonaSummary } from '../api';

interface BackgroundScreenProps {
  profile: UserProfile;
  sampleKeys: SamplePersonaSummary[];
  busy: boolean;
  onSaveProfile: (next: UserProfile) => Promise<void>;
  onUploadCv: (formData: FormData) => Promise<void>;
  onLoadSample: (key: string) => Promise<void>;
  onProceedToMatches: () => void;
}

const ALL_CITIES = ['Bengaluru', 'Mumbai', 'Delhi-NCR', 'Chennai', 'Hyderabad', 'Pune'];
const ALL_STAGES: StartupStage[] = ['Seed', 'Series A', 'Series B', 'Series C+', 'Growth', 'Bootstrapped'];

function TagEditor({
  label,
  icon,
  items,
  placeholder,
  badgeClass,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  items: string[];
  placeholder: string;
  badgeClass: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!items.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...items, trimmed]);
    }
    setDraft('');
  };

  return (
    <div className="rounded-xl border border-stone-200/90 bg-white p-4">
      <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
        {icon}
        <span>{label}</span>
        <span className="ml-auto rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
          {items.length}
        </span>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {items.length === 0 ? (
          <span className="text-xs italic text-stone-400">None extracted yet — add below</span>
        ) : (
          items.map((item) => (
            <span
              key={item}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass}`}
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x !== item))}
                className="rounded-full p-0.5 opacity-60 hover:bg-black/10 hover:opacity-100"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))
        )}
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-stone-200 bg-stone-50/70 px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
    </div>
  );
}

export const BackgroundScreen: React.FC<BackgroundScreenProps> = ({
  profile,
  sampleKeys,
  busy,
  onSaveProfile,
  onUploadCv,
  onLoadSample,
  onProceedToMatches,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [cvText, setCvText] = useState(profile.rawCvText || '');
  const [localProfile, setLocalProfile] = useState<UserProfile>(profile);
  const [savedBanner, setSavedBanner] = useState(false);

  React.useEffect(() => {
    setLocalProfile(profile);
    setCvText(profile.rawCvText || '');
  }, [profile]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    await onUploadCv(fd);
    e.target.value = '';
  };

  const handleExtractFromText = async () => {
    if (!cvText.trim()) return;
    const fd = new FormData();
    fd.append('rawText', cvText);
    await onUploadCv(fd);
  };

  const handleSaveAndRank = async () => {
    await onSaveProfile({ ...localProfile, rawCvText: cvText });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
    onProceedToMatches();
  };

  const toggleCity = (city: string) => {
    const exists = localProfile.preferredCities.includes(city);
    setLocalProfile({
      ...localProfile,
      preferredCities: exists
        ? localProfile.preferredCities.filter((c) => c !== city)
        : [...localProfile.preferredCities, city],
    });
  };

  const toggleStage = (stage: StartupStage) => {
    const exists = localProfile.preferredStages.includes(stage);
    setLocalProfile({
      ...localProfile,
      preferredStages: exists
        ? localProfile.preferredStages.filter((s) => s !== stage)
        : [...localProfile.preferredStages, stage],
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Sample Loader */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs lg:flex-row lg:items-center">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            Step 1 of 3 · Resume and profile
          </div>
          <h2 className="font-serif-display text-3xl tracking-tight text-stone-900">
            Add your background
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">
            Upload your CV (PDF, DOCX, TXT) or paste your resume below. We extract your{' '}
            <span className="font-medium text-stone-900">education, past companies, skills, and interests</span>{' '}
            to rank Indian startup founders you share genuine common ground with.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Try instant sample personas
          </span>
          <div className="flex flex-wrap gap-2">
            {sampleKeys.map((s) => (
              <button
                key={s.key}
                type="button"
                disabled={busy}
                onClick={() => onLoadSample(s.key)}
                className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-left text-xs font-medium text-stone-700 transition hover:border-stone-900 hover:bg-white disabled:opacity-50"
              >
                <div className="font-semibold text-stone-900">{s.name}</div>
                <div className="text-[11px] text-stone-500">
                  {s.education[0]} · {s.pastCompanies[0] || 'Builder'}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Upload & Paste CV + Quick Answers */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">Upload CV or Paste Resume</h3>
              {localProfile.cvFileName && (
                <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-600">
                  <FileText className="h-3 w-3" />
                  {localProfile.cvFileName}
                </span>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50/70 px-4 py-6 text-center transition hover:border-stone-900 hover:bg-stone-50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900 text-white">
                <Upload className="h-4 w-4" />
              </div>
              <div className="text-sm font-medium text-stone-900">
                Click to upload PDF, DOCX, or TXT resume
              </div>
              <div className="text-xs text-stone-500">
                Parsed locally on your server — no external LLM API key needed
              </div>
            </button>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Or paste resume / LinkedIn text directly
              </label>
              <textarea
                rows={7}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                placeholder="Paste your education, past companies, skills, projects..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50/60 p-3 font-mono-code text-xs leading-relaxed text-stone-800 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={busy || cvText.trim().length < 20}
                onClick={handleExtractFromText}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Extract Facts from Resume Text
              </button>
            </div>
          </div>

          {/* Quick Answers */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs space-y-3.5">
            <h3 className="text-sm font-semibold text-stone-900">Quick Profile & Preferences</h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">Full Name</label>
                <input
                  type="text"
                  value={localProfile.name}
                  onChange={(e) => setLocalProfile({ ...localProfile, name: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">Current / Target Title</label>
                <input
                  type="text"
                  value={localProfile.currentRole}
                  onChange={(e) => setLocalProfile({ ...localProfile, currentRole: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">Your Test Email (for Safe Send)</label>
                <input
                  type="email"
                  value={localProfile.email}
                  onChange={(e) => setLocalProfile({ ...localProfile, email: e.target.value })}
                  placeholder="you@gmail.com"
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">Current City</label>
                <input
                  type="text"
                  value={localProfile.city}
                  onChange={(e) => setLocalProfile({ ...localProfile, city: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                What excites you about startups? (Used in cold email personalisation)
              </label>
              <input
                type="text"
                value={localProfile.whyStartups}
                onChange={(e) => setLocalProfile({ ...localProfile, whyStartups: e.target.value })}
                placeholder="e.g. shipping zero-to-one AI developer tools with tight feedback loops"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">Preferred Indian Startup Hubs</label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_CITIES.map((city) => {
                  const active = localProfile.preferredCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleCity(city)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-stone-900 text-white'
                          : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">Preferred Startup Stages</label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_STAGES.map((stage) => {
                  const active = localProfile.preferredStages.includes(stage);
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => toggleStage(stage)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-amber-600 text-white'
                          : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {stage}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Extracted Facts Inspector */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-stone-200/90 bg-stone-100/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Extracted Facts Used for Matching & Personalisation
                </h3>
                <p className="text-xs text-stone-500">
                  Review or edit these chips. Every cold email stays strictly grounded in these facts.
                </p>
              </div>
              {savedBanner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <TagEditor
                label="Education"
                icon={<GraduationCap className="h-3.5 w-3.5" />}
                items={localProfile.education}
                placeholder="e.g. IIT Bombay, BITS Pilani"
                badgeClass="bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200"
                onChange={(education) => setLocalProfile({ ...localProfile, education })}
              />

              <TagEditor
                label="Past Companies"
                icon={<Briefcase className="h-3.5 w-3.5" />}
                items={localProfile.pastCompanies}
                placeholder="e.g. Microsoft, Flipkart, Freshworks"
                badgeClass="bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                onChange={(pastCompanies) => setLocalProfile({ ...localProfile, pastCompanies })}
              />

              <TagEditor
                label="Skills & Tech Stack"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                items={localProfile.skills}
                placeholder="e.g. TypeScript, Python, LLMs, Go"
                badgeClass="bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                onChange={(skills) => setLocalProfile({ ...localProfile, skills })}
              />

              <TagEditor
                label="Domain Interests"
                icon={<MapPin className="h-3.5 w-3.5" />}
                items={localProfile.interests}
                placeholder="e.g. AI & Foundation Models, Fintech"
                badgeClass="bg-stone-100 text-stone-800 ring-1 ring-stone-200"
                onChange={(interests) => setLocalProfile({ ...localProfile, interests })}
              />
            </div>

            <div className="mt-4">
              <TagEditor
                label="Target Roles"
                icon={<Briefcase className="h-3.5 w-3.5" />}
                items={localProfile.targetRoles}
                placeholder="e.g. Founding Full-Stack Engineer, Product Engineer"
                badgeClass="bg-sky-50 text-sky-800 ring-1 ring-sky-200"
                onChange={(targetRoles) => setLocalProfile({ ...localProfile, targetRoles })}
              />
            </div>

            <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row">
              <div className="text-xs text-stone-600">
                Ready to rank <span className="font-semibold text-stone-900">Indian startup founders</span> based on your background?
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveAndRank}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-stone-800 disabled:opacity-50"
              >
                Save & Find the Right People →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
