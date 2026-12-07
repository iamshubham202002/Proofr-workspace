import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import {
  BookOpen,
  FlaskConical,
  Users,
  UserRoundSearch,
  Mail,
} from 'lucide-react';
import './index.css';
import {
  fetchAppState,
  loadSamplePersona,
  saveProfile,
  uploadOrParseCv,
} from './api';
import { RankedMatch, OutreachRecord, UserProfile } from '../shared/types';
import { BackgroundScreen } from './components/BackgroundScreen';
import { PeopleRankScreen } from './components/PeopleRankScreen';
import { ProfileViewScreen } from './components/ProfileViewScreen';
import { EmailComposerScreen } from './components/EmailComposerScreen';
import { TrackerScreen } from './components/TrackerScreen';
import { EmailLabModal } from './components/EmailLabModal';

type Screen = 'background' | 'people' | 'profile' | 'email' | 'tracker';

const NAV = [
  { id: 'background' as const, label: '1. Background', icon: UserRoundSearch },
  { id: 'people' as const, label: '2. People', icon: Users },
  { id: 'email' as const, label: '3. Send', icon: Mail },
  { id: 'tracker' as const, label: 'Tracker', icon: FlaskConical },
];

function App() {
  const [screen, setScreen] = useState<Screen>('background');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [matches, setMatches] = useState<RankedMatch[]>([]);
  const [outreach, setOutreach] = useState<OutreachRecord[]>([]);
  const [sampleKeys, setSampleKeys] = useState<Array<{ key: string; name: string; currentRole: string; education: string[]; pastCompanies: string[] }>>([]);
  const [selectedFounderId, setSelectedFounderId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [emailLabOpen, setEmailLabOpen] = useState(false);

  useEffect(() => {
    fetchAppState()
      .then((state) => {
        setProfile(state.profile);
        setMatches(state.matches);
        setOutreach(state.outreach);
        setSampleKeys(state.sampleKeys);
        setSelectedFounderId(state.matches[0]?.founder.id || '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load application'));
  }, []);

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">
        <div className="text-sm text-stone-600">{error || 'Loading FoundrReach...'}</div>
      </div>
    );
  }

  const inspectProfile = (founderId: string) => {
    setSelectedFounderId(founderId);
    setScreen('profile');
  };

  const draftEmail = (founderId: string) => {
    setSelectedFounderId(founderId);
    setScreen('email');
  };

  const selectedMatch = matches.find((match) => match.founder.id === selectedFounderId);
  const allMatchesForStartup = selectedMatch
    ? matches.filter((match) => match.startup.id === selectedMatch.startup.id)
    : [];

  return (
    <div className="min-h-screen bg-[#f8f7f4]">
      <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#f8f7f4]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 py-3 lg:px-7">
          <button type="button" onClick={() => setScreen('background')} className="flex items-center gap-2 text-left">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-stone-900">FoundrReach <span className="text-amber-700">India</span></div>
              <div className="text-[10px] text-stone-500">Startup founder outreach intelligence</div>
            </div>
          </button>
          <nav className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    screen === item.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={() => setEmailLabOpen(true)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Email Lab
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-6 lg:px-7">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{error}</div>
        )}
        {screen === 'background' && (
          <BackgroundScreen
            profile={profile}
            sampleKeys={sampleKeys}
            busy={busy}
            onSaveProfile={async (next) => {
              setBusy(true);
              setError('');
              try {
                const result = await saveProfile(next);
                setProfile(result.profile);
                setMatches(result.matches);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not save profile');
              } finally {
                setBusy(false);
              }
            }}
            onUploadCv={async (formData) => {
              setBusy(true);
              setError('');
              try {
                const result = await uploadOrParseCv(formData);
                setProfile(result.profile);
                setMatches(result.matches);
                setSelectedFounderId(result.matches[0]?.founder.id || '');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not parse CV');
              } finally {
                setBusy(false);
              }
            }}
            onLoadSample={async (key) => {
              setBusy(true);
              setError('');
              try {
                const result = await loadSamplePersona(key);
                setProfile(result.profile);
                setMatches(result.matches);
                setSelectedFounderId(result.matches[0]?.founder.id || '');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not load sample');
              } finally {
                setBusy(false);
              }
            }}
            onProceedToMatches={() => setScreen('people')}
          />
        )}
        {screen === 'people' && (
          <PeopleRankScreen
            matches={matches}
            onInspectProfile={inspectProfile}
            onDraftEmail={draftEmail}
          />
        )}
        {screen === 'profile' && (
          <ProfileViewScreen
            match={selectedMatch}
            allMatchesForStartup={allMatchesForStartup}
            onBackToPeople={() => setScreen('people')}
            onSelectFounder={setSelectedFounderId}
            onDraftEmail={draftEmail}
          />
        )}
        {screen === 'email' && (
          <EmailComposerScreen
            profile={profile}
            matches={matches}
            selectedFounderId={selectedFounderId}
            onSelectFounder={setSelectedFounderId}
            onOutreachUpdated={setOutreach}
            onGoToTracker={() => setScreen('tracker')}
          />
        )}
        {screen === 'tracker' && (
          <TrackerScreen
            outreach={outreach}
            onOutreachUpdated={setOutreach}
            onReopenComposer={draftEmail}
            onFindPeople={() => setScreen('people')}
          />
        )}
      </main>

      <EmailLabModal open={emailLabOpen} matches={matches} onClose={() => setEmailLabOpen(false)} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
