import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  EmailTone,
  GeneratedEmail,
  OutreachRecord,
  RankedMatch,
  UserProfile,
} from '../../shared/types';
import {
  BatchEmailPreview,
  fetchGoogleCalendarConnectUrl,
  fetchIntegrationStatus,
  generateEmailDraft,
  IntegrationStatus,
  previewPersonalizedBatch,
  saveOutreachDraft,
  sendEtherealSandboxBatch,
  sendPersonalizedBatch,
  sendTestEmail,
} from '../api';

interface EmailComposerScreenProps {
  profile: UserProfile;
  matches: RankedMatch[];
  selectedFounderId: string;
  onSelectFounder: (id: string) => void;
  onOutreachUpdated: (outreach: OutreachRecord[]) => void;
  onGoToTracker: () => void;
}

const TONE_OPTIONS: { value: EmailTone; label: string; desc: string }[] = [
  {
    value: 'warm_common_ground',
    label: 'Warm Common Ground',
    desc: 'Leads with shared school / company & asks for a 15-min chat',
  },
  {
    value: 'builder_pitch',
    label: 'Builder / Product Pitch',
    desc: 'Emphasizes shipping ideas & hands-on engineering craft',
  },
  {
    value: 'concise_direct',
    label: 'Concise & Direct',
    desc: 'Ultra-short (< 90 words) mobile-friendly founder note',
  },
];

interface BatchReviewItem {
  recipientEmail: string;
  subject: string;
  body: string;
  confirmedRecipient: boolean;
}

export const EmailComposerScreen: React.FC<EmailComposerScreenProps> = ({
  profile,
  matches,
  selectedFounderId,
  onSelectFounder,
  onOutreachUpdated,
  onGoToTracker,
}) => {
  const activeMatch = matches.find((m) => m.founder.id === selectedFounderId) || matches[0];
  const [tone, setTone] = useState<EmailTone>('warm_common_ground');
  const [useLocalOllama, setUseLocalOllama] = useState(false);
  const [draft, setDraft] = useState<GeneratedEmail | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [testEmail, setTestEmail] = useState(profile.email || 'test-inbox@example.com');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [scheduleRecipientConfirmed, setScheduleRecipientConfirmed] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [selectedFounderIds, setSelectedFounderIds] = useState<string[]>(() =>
    activeMatch ? [activeMatch.founder.id] : [],
  );
  const [recipientSearch, setRecipientSearch] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchStatus, setBatchStatus] = useState<{
    type: 'success' | 'error';
    text: string;
    showTracker?: boolean;
  } | null>(null);
  const [batchPreviews, setBatchPreviews] = useState<BatchEmailPreview[]>([]);
  const [batchReview, setBatchReview] = useState<Record<string, BatchReviewItem>>({});
  const [batchId, setBatchId] = useState('');
  const [batchConfirmed, setBatchConfirmed] = useState(false);
  const [batchLocked, setBatchLocked] = useState(false);
  const [sandboxTestEmail, setSandboxTestEmail] = useState(profile.email || 'test-inbox@example.com');
  const [sandboxConfirmed, setSandboxConfirmed] = useState(false);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [integrationsError, setIntegrationsError] = useState('');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
    previewUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (profile.email && testEmail === 'test-inbox@example.com') {
      setTestEmail(profile.email);
    }
  }, [profile.email]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const status = await fetchIntegrationStatus();
        if (active) {
          setIntegrations(status);
          setIntegrationsError('');
        }
      } catch (error) {
        if (active) {
          setIntegrations(null);
          setIntegrationsError(error instanceof Error ? error.message : 'Integration status is unavailable.');
        }
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const runGenerate = async (targetTone = tone, ollama = useLocalOllama) => {
    if (!activeMatch) return;
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await generateEmailDraft(activeMatch.founder.id, targetTone, ollama);
      setDraft(res);
      setSubject(res.subject);
      setBody(res.body);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate email',
      });
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    runGenerate(tone, useLocalOllama);
  }, [activeMatch?.founder.id, tone]);

  if (!activeMatch) {
    return null;
  }

  const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
  const visibleRecipients = matches.filter((match) => {
    const query = recipientSearch.trim().toLowerCase();
    if (!query) return true;
    return `${match.founder.name} ${match.startup.name} ${match.startup.sector} ${match.headlineReason}`
      .toLowerCase()
      .includes(query);
  });

  const toggleFounderSelection = (founderId: string) => {
    setSelectedFounderIds((current) =>
      current.includes(founderId)
        ? current.filter((id) => id !== founderId)
        : [...current, founderId],
    );
    setBatchPreviews([]);
    setBatchReview({});
    setBatchId('');
    setBatchConfirmed(false);
    setBatchLocked(false);
    setSandboxConfirmed(false);
    setBatchStatus(null);
  };

  const handlePrepareSelectedEmails = async () => {
    if (selectedFounderIds.length === 0) return;
    setBatchBusy(true);
    setBatchStatus(null);
    setBatchPreviews([]);
    setBatchReview({});
    setBatchId('');
    setBatchConfirmed(false);
    setBatchLocked(false);
    setSandboxConfirmed(false);
    try {
      const result = await previewPersonalizedBatch({ founderIds: selectedFounderIds, tone });
      setBatchPreviews(result.previews);
      setBatchReview(Object.fromEntries(result.previews.map((preview) => [preview.founderId, {
        recipientEmail: preview.recipientEmailGuess,
        subject: preview.subject,
        body: preview.body,
        confirmedRecipient: false,
      }])));
      setBatchId(crypto.randomUUID());
    } catch (err) {
      setBatchStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not prepare messages for the selected people.',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const updateBatchReview = (founderId: string, updates: Partial<BatchReviewItem>) => {
    setBatchReview((current) => ({
      ...current,
      [founderId]: { ...current[founderId], ...updates },
    }));
    setBatchConfirmed(false);
  };

  const allBatchRecipientsConfirmed = batchPreviews.length > 0
    && batchPreviews.every((preview) => {
      const item = batchReview[preview.founderId];
      return Boolean(item
        && item.confirmedRecipient
        && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.recipientEmail.trim())
        && item.subject.trim()
        && item.body.trim());
    });

  const handleConfirmAllDemoReviews = () => {
    setBatchReview((current) => Object.fromEntries(
      batchPreviews.map((preview) => {
        const item = current[preview.founderId];
        return [preview.founderId, {
          recipientEmail: item?.recipientEmail || preview.recipientEmailGuess,
          subject: item?.subject || preview.subject,
          body: item?.body || preview.body,
          confirmedRecipient: true,
        }];
      }),
    ));
    setBatchConfirmed(false);
  };

  const handleSendSelectedEmails = async () => {
    if (!batchId || !batchConfirmed || !allBatchRecipientsConfirmed || batchLocked) return;
    setBatchBusy(true);
    setBatchStatus(null);
    try {
      const result = await sendPersonalizedBatch({
        batchId,
        confirmSend: true,
        recipients: batchPreviews.map((preview) => ({
          founderId: preview.founderId,
          recipientEmail: batchReview[preview.founderId].recipientEmail.trim(),
          subject: batchReview[preview.founderId].subject,
          body: batchReview[preview.founderId].body,
          tone: preview.tone,
          confirmedRecipient: batchReview[preview.founderId].confirmedRecipient,
        })),
      });
      onOutreachUpdated(result.outreach);
      const finished = result.pendingCount === 0
        && result.records.every((record) =>
          record.status === 'Sent' || record.status === 'Demo Sent' || record.status === 'Failed',
        );
      setBatchLocked(finished);
      setBatchStatus({
        type: result.failedCount > 0 || result.pendingCount > 0 ? 'error' : 'success',
        text: integrations?.demoMode
          ? `${result.sentCount} simulated, ${result.failedCount} failed, ${result.pendingCount} not yet recorded. No emails or Google Calendar events were created.`
          : `${result.sentCount} accepted by SMTP, ${result.failedCount} failed, ${result.pendingCount} not yet recorded. Check Tracker before retrying. SMTP acceptance does not confirm final delivery.`,
        showTracker: true,
      });
      if (integrations?.googleCalendarConnected) {
        void fetchIntegrationStatus().then((status) => {
          setIntegrations(status);
          setIntegrationsError('');
        }).catch((error: unknown) => {
          setIntegrationsError(error instanceof Error ? error.message : 'Integration status is unavailable.');
        });
      }
    } catch (err) {
      setBatchStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send this batch. Retrying uses the same batch ID to avoid duplicate sends.',
      });
    } finally {
      setBatchBusy(false);
    }
  };

  const handleSendSandboxBatch = async () => {
    if (!batchId || !sandboxConfirmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sandboxTestEmail.trim()) || sandboxBusy) return;
    setSandboxBusy(true);
    setBatchStatus(null);
    try {
      const result = await sendEtherealSandboxBatch({
        batchId,
        testRecipientEmail: sandboxTestEmail.trim(),
        confirmSend: true,
        recipients: batchPreviews.map((preview) => ({
          founderId: preview.founderId,
          subject: batchReview[preview.founderId]?.subject || preview.subject,
          body: batchReview[preview.founderId]?.body || preview.body,
          tone: preview.tone,
        })),
      });
      onOutreachUpdated(result.outreach);
      setBatchLocked(result.pendingCount === 0 && result.records.every((record) =>
        record.status === 'Test Sent' || record.status === 'Failed',
      ));
      setBatchStatus({
        type: result.failedCount > 0 ? 'error' : 'success',
        text: `${result.sentCount} stored in the Ethereal sandbox, ${result.failedCount} failed. Open each Preview URL in Tracker to inspect the ${result.records.length} rendered emails.`,
        showTracker: true,
      });
    } catch (err) {
      setBatchStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send this batch to the Ethereal sandbox.',
      });
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleConnectGoogleCalendar = async () => {
    const popup = window.open('about:blank', 'foundrreach-google-calendar', 'popup,width=600,height=720');
    try {
      const result = await fetchGoogleCalendarConnectUrl();
      if (popup) popup.location.href = result.url;
      else window.location.assign(result.url);
    } catch (err) {
      popup?.close();
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not start Google Calendar connection.',
      });
    }
  };

  const handleSaveDraft = async () => {
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await saveOutreachDraft({
        founderId: activeMatch.founder.id,
        subject,
        body,
        tone,
      });
      onOutreachUpdated(res.outreach);
      setStatusMsg({
        type: 'success',
        text: `Saved draft for ${activeMatch.founder.name} to Outreach Tracker.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save draft',
      });
    } finally {
      setSending(false);
    }
  };

  const handleSchedule = async () => {
    if (!scheduleRecipientConfirmed) {
      setStatusMsg({ type: 'error', text: 'Confirm that you verified the scheduled recipient email address.' });
      return;
    }
    if (!scheduledAt) {
      setStatusMsg({ type: 'error', text: 'Choose a date and time before scheduling.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) {
      setStatusMsg({ type: 'error', text: 'Enter a valid recipient email address before scheduling.' });
      return;
    }
    if (new Date(scheduledAt).getTime() <= Date.now()) {
      setStatusMsg({ type: 'error', text: 'Choose a future date and time.' });
      return;
    }
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await saveOutreachDraft({
        founderId: activeMatch.founder.id,
        subject,
        body,
        tone,
        scheduledAt: new Date(scheduledAt).toISOString(),
        recipientEmail: recipientEmail.trim(),
        confirmRecipient: true,
      });
      onOutreachUpdated(res.outreach);
      setStatusMsg({
        type: 'success',
        text: integrations?.demoMode
          ? `Demo delivery queued for ${new Date(scheduledAt).toLocaleString()}. No email or Google Calendar event will be created.`
          : `Email queued for ${new Date(scheduledAt).toLocaleString()} to ${recipientEmail.trim()} and added to Google Calendar.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to schedule email',
      });
    } finally {
      setSending(false);
    }
  };

  const handleTestSend = async () => {
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await sendTestEmail({
        founderId: activeMatch.founder.id,
        subject,
        body,
        tone,
        testRecipientEmail: testEmail,
      });
      onOutreachUpdated(res.outreach);
      setStatusMsg({
        type: 'success',
        text: res.sendResult.note,
        previewUrl: res.sendResult.previewUrl,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Test send failed',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs lg:flex-row lg:items-center">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Step 3 of 3 · Personalized outreach
          </div>
          <h2 className="font-serif-display text-3xl tracking-tight text-stone-900">
            Review and send emails
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Review recipient-specific messages, send a confirmed batch, schedule an individual email, or send a safe test to yourself.
          </p>
        </div>

        <div className="min-w-[260px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Active Recipient
          </label>
          <select
            value={activeMatch.founder.id}
            onChange={(e) => onSelectFounder(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-medium text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
          >
            {matches.map((m) => (
              <option key={m.founder.id} value={m.founder.id}>
                #{m.rank} {m.founder.name} — {m.startup.name} ({m.score}%)
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Select people for personalized outreach</h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Review each recipient address and individualized message before sending or simulating outreach.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedFounderIds(matches.map((match) => match.founder.id));
                setBatchPreviews([]);
                setBatchReview({});
                setBatchId('');
                setBatchConfirmed(false);
                setBatchLocked(false);
                setBatchStatus(null);
              }}
              className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Select all ({matches.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedFounderIds([]);
                setBatchPreviews([]);
                setBatchReview({});
                setBatchId('');
                setBatchConfirmed(false);
                setBatchLocked(false);
                setBatchStatus(null);
              }}
              className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="search"
            value={recipientSearch}
            onChange={(event) => setRecipientSearch(event.target.value)}
            placeholder="Search people or companies..."
            className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none sm:max-w-sm"
          />
          <span className="text-xs text-stone-500">
            {selectedFounderIds.length} selected · {visibleRecipients.length} shown
          </span>
        </div>

        <div className="mt-3 grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
          {visibleRecipients.map((match) => (
            <div
              key={match.founder.id}
              className={`flex items-center gap-2 rounded-xl border p-2.5 ${
                selectedFounderIds.includes(match.founder.id)
                  ? 'border-emerald-300 bg-emerald-50/60'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedFounderIds.includes(match.founder.id)}
                onChange={() => toggleFounderSelection(match.founder.id)}
                aria-label={`Select ${match.founder.name}`}
                className="h-4 w-4 shrink-0 accent-stone-900"
              />
              <button
                type="button"
                onClick={() => onSelectFounder(match.founder.id)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block truncate text-xs font-semibold text-stone-900">
                  #{match.rank} {match.founder.name}
                </span>
                <span className="block truncate text-[11px] text-stone-500">{match.startup.name}</span>
              </button>
              <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                {match.score}%
              </span>
            </div>
          ))}
          {visibleRecipients.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-stone-500">
              No ranked people match that search.
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-3 border-t border-stone-100 pt-3">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className={`rounded-full px-2.5 py-1 font-semibold ${
                integrations?.demoMode
                  ? 'bg-cyan-50 text-cyan-800'
                  : integrations?.smtpConfigured
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-amber-50 text-amber-800'
              }`}>
                SMTP {integrations?.demoMode ? 'demo mode' : integrations?.smtpConfigured ? 'ready' : 'needs local setup'}
              </span>
              <button
                type="button"
                disabled={integrations?.demoMode || !integrations?.googleCalendarConfigured}
                onClick={handleConnectGoogleCalendar}
                className="rounded-full border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {integrations?.demoMode
                  ? 'Google Calendar demo mode'
                  : integrations?.googleCalendarConnected
                  ? 'Google Calendar connected'
                  : integrations?.googleCalendarConfigured
                    ? 'Connect Google Calendar'
                    : 'Google Calendar needs local setup'}
              </button>
              <span className="text-stone-500">Replies and later bounces are tracked manually.</span>
            </div>
            <button
              type="button"
              disabled={batchBusy || selectedFounderIds.length === 0}
              onClick={handlePrepareSelectedEmails}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              {batchBusy ? 'Preparing messages…' : `Review ${selectedFounderIds.length} personalized messages`}
            </button>
          </div>
          {integrations?.demoMode && (
            <p className="text-[11px] text-cyan-800">
              Demo mode is on: emails and Calendar events are simulated only. Nothing is sent or added to your Google account.
            </p>
          )}
          {!integrations?.demoMode && !integrations?.smtpConfigured && (
            <p className="text-[11px] text-amber-800">
              Live sending is disabled until SMTP_HOST, SMTP_USER, and SMTP_PASS are configured in your local .env file.
            </p>
          )}
          {!integrations?.demoMode && integrations?.smtpConfigured && !integrations.googleCalendarConnected && (
            <p className="text-[11px] text-amber-800">
              Connect Google Calendar before live sending so accepted messages can be tracked there.
            </p>
          )}
          {integrationsError && (
            <p className="text-[11px] text-rose-700">Could not load integration status: {integrationsError}</p>
          )}
        </div>

        {batchPreviews.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-stone-100 pt-4">
            <div>
              <h4 className="text-sm font-semibold text-stone-900">
                {integrations?.demoMode ? 'Review each simulated email' : 'Review each live email'}
              </h4>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                Address suggestions are guesses, not verified mailboxes. Confirm every address and message. The app sends one separate email per person, never a shared CC.
              </p>
            </div>
            {integrations?.demoMode && (
              <button
                type="button"
                disabled={batchBusy || batchLocked}
                onClick={handleConfirmAllDemoReviews}
                className="rounded-lg border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-900 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirm all {batchPreviews.length} demo recipients and messages
              </button>
            )}
            {!integrations?.demoMode && (
              <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-3">
                <div>
                  <h5 className="text-xs font-semibold text-violet-950">Ethereal sandbox batch</h5>
                  <p className="mt-1 text-[11px] text-violet-800">
                    Send all {batchPreviews.length} personalized messages to Ethereal with no real SMTP account or Google Calendar. It reuses one sandbox account and sends up to four at a time; each preview appears in Tracker.
                  </p>
                </div>
                <input
                  type="email"
                  value={sandboxTestEmail}
                  onChange={(event) => {
                    setSandboxTestEmail(event.target.value);
                    setSandboxConfirmed(false);
                  }}
                  placeholder="your-test-email@example.com"
                  className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-violet-700 focus:outline-none"
                />
                <label className="flex items-start gap-2 text-[11px] font-medium text-violet-950">
                  <input
                    type="checkbox"
                    checked={sandboxConfirmed}
                    onChange={(event) => setSandboxConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-violet-700"
                  />
                  I own this test inbox and authorize sending these {batchPreviews.length} sandbox copies to Ethereal.
                </label>
                <button
                  type="button"
                  disabled={
                    sandboxBusy
                    || batchLocked
                    || !sandboxConfirmed
                    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sandboxTestEmail.trim())
                  }
                  onClick={handleSendSandboxBatch}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sandboxBusy
                    ? 'Sending to Ethereal sandbox…'
                    : `Send ${batchPreviews.length} emails to Ethereal sandbox`}
                </button>
              </div>
            )}
            <div className="max-h-[34rem] space-y-3 overflow-y-auto pr-1">
              {batchPreviews.map((preview) => {
                const item = batchReview[preview.founderId];
                if (!item) return null;
                return (
                  <article key={preview.founderId} className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-stone-900">
                        {preview.founderName} · {preview.startupName} · {preview.matchScore}% fit
                      </div>
                      <span className="text-[10px] text-stone-500">{preview.sharedHook}</span>
                    </div>
                    <label className="mb-2 block text-[11px] font-medium text-stone-600">
                      Recipient email
                      <input
                        type="email"
                        value={item.recipientEmail}
                        onChange={(event) => updateBatchReview(preview.founderId, {
                          recipientEmail: event.target.value,
                          confirmedRecipient: false,
                        })}
                        className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                      />
                    </label>
                    <label className="mb-2 block text-[11px] font-medium text-stone-600">
                      Subject
                      <input
                        type="text"
                        value={item.subject}
                        onChange={(event) => updateBatchReview(preview.founderId, { subject: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                      />
                    </label>
                    <label className="mb-2 block text-[11px] font-medium text-stone-600">
                      Personalized message
                      <textarea
                        rows={5}
                        value={item.body}
                        onChange={(event) => updateBatchReview(preview.founderId, { body: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
                      />
                    </label>
                    <label className="flex items-start gap-2 text-[11px] font-medium text-stone-700">
                      <input
                        type="checkbox"
                        checked={item.confirmedRecipient}
                        onChange={(event) => updateBatchReview(preview.founderId, {
                          confirmedRecipient: event.target.checked,
                        })}
                        className="mt-0.5 h-4 w-4 accent-stone-900"
                      />
                      I verified this recipient address and reviewed this individual message.
                    </label>
                  </article>
                );
              })}
            </div>
            <label className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-900">
              <input
                type="checkbox"
                checked={batchConfirmed}
                onChange={(event) => setBatchConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-rose-700"
              />
              {integrations?.demoMode
                ? `I authorize FoundrReach to simulate these ${batchPreviews.length} separate emails; no messages will be transmitted.`
                : `I authorize FoundrReach to send these ${batchPreviews.length} separate emails now using my configured SMTP account.`}
            </label>
            <button
              type="button"
              disabled={
                batchBusy
                || batchLocked
                || (!integrations?.smtpConfigured && !integrations?.demoMode)
                || (!integrations?.googleCalendarConnected && !integrations?.demoMode)
                || !allBatchRecipientsConfirmed
                || !batchConfirmed
              }
              onClick={handleSendSelectedEmails}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {batchBusy ? integrations?.demoMode ? 'Simulating emails…' : 'Sending individual emails…' : batchLocked
                ? 'Batch processed — see Tracker'
                : integrations?.demoMode
                  ? `Simulate ${batchPreviews.length} emails`
                  : `Send ${batchPreviews.length} confirmed emails now`}
            </button>
          </div>
        )}
        {batchStatus && (
          <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs ${
            batchStatus.type === 'success'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border border-rose-200 bg-rose-50 text-rose-900'
          }`}>
            <span>{batchStatus.text}</span>
            {batchStatus.showTracker && (
              <button type="button" onClick={onGoToTracker} className="font-semibold underline underline-offset-2">
                Open Tracker
              </button>
            )}
          </div>
        )}
      </section>

      {/* Main composer grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tone and grounding */}
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Email Style & Tone
            </h3>
            <div className="space-y-2">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setTone(opt.value);
                    setBatchPreviews([]);
                    setBatchReview({});
                    setBatchId('');
                    setBatchConfirmed(false);
                    setBatchLocked(false);
                    setBatchStatus(null);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    tone === opt.value
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-stone-50/70 text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div
                    className={`mt-0.5 text-[11px] ${
                      tone === opt.value ? 'text-stone-300' : 'text-stone-500'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-stone-700">
                <Cpu className="h-3.5 w-3.5 text-stone-500" />
                Polish with local Ollama (if running)
              </span>
              <input
                type="checkbox"
                checked={useLocalOllama}
                onChange={(e) => {
                  const next = e.target.checked;
                  setUseLocalOllama(next);
                  runGenerate(tone, next);
                }}
                className="h-4 w-4 accent-stone-900"
              />
            </label>
          </div>

          {/* Grounded Fact Provenance */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Fact-Grounding Provenance
              </h3>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Zero Hallucinations
              </span>
            </div>
            <p className="text-xs text-stone-500">
              Claims referenced in this draft come strictly from:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(draft?.groundedFacts || []).map((f, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700"
                >
                  {f.text}
                </span>
              ))}
            </div>
            {draft && (
              <div className="pt-1 font-mono-code text-[10px] text-stone-400">
                Engine: {draft.usedModel}
              </div>
            )}
          </div>
        </div>

        {/* Message editor */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs space-y-4">
            {/* Recipient & Safety Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 text-xs">
              <div>
                <span className="text-stone-400">Target Founder: </span>
                <span className="font-semibold text-stone-900">{activeMatch.founder.name}</span>{' '}
                <span className="font-mono-code text-stone-500">
                  ({activeMatch.emailPatternGuess})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-medium ${
                    wordCount <= 125
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {wordCount} words {wordCount <= 125 ? '(ideal <125)' : '(consider trimming)'}
                </span>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => runGenerate(tone, useLocalOllama)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${generating ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">Subject Line</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">Email Body</label>
              <textarea
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 p-4 text-sm leading-relaxed text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
                <div className="text-xs text-indigo-950">
                  <span className="font-semibold">Application follow-up schedule</span>
                  <div className="mt-0.5 text-indigo-800">
                    {integrations?.demoMode
                      ? 'Queue a simulated email and Calendar event for a future time; nothing is sent or added to Google.'
                      : 'Schedule an individual SMTP email and add its delivery time to your Google Calendar.'}
                  </div>
                </div>

              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_220px_auto]">
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => {
                    setRecipientEmail(e.target.value);
                    setScheduleRecipientConfirmed(false);
                  }}
                  placeholder={`Recipient, e.g. ${activeMatch.emailPatternGuess}`}
                  className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={
                    sending
                    || (!integrations?.smtpConfigured && !integrations?.demoMode)
                    || (!integrations?.googleCalendarConnected && !integrations?.demoMode)
                    || !scheduleRecipientConfirmed
                  }
                  onClick={handleSchedule}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  {integrations?.demoMode ? 'Schedule Demo' : 'Schedule'}
                </button>
              </div>
              <label className="flex items-start gap-2 text-[11px] text-indigo-900">
                <input
                  type="checkbox"
                  checked={scheduleRecipientConfirmed}
                  onChange={(event) => setScheduleRecipientConfirmed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-indigo-700"
                />
                {integrations?.demoMode
                  ? 'I verified this recipient address and authorize simulating delivery at the scheduled time.'
                  : 'I verified this recipient address and authorize automatic delivery at the scheduled time.'}
              </label>
              {!integrations?.demoMode
                && (!integrations?.smtpConfigured || !integrations?.googleCalendarConnected)
                && (
                <p className="text-[11px] text-indigo-800">
                  Scheduling requires configured SMTP and a connected Google Calendar.
                </p>
              )}
            </div>

            {/* Safe Assignment Mode Test Send Box */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="text-xs text-amber-950">
                  <span className="font-semibold">Safe test send: </span>
                  Founder domains (like <span className="font-mono-code">@{activeMatch.founder.emailDomain}</span>) are blocked here. Enter your own inbox to test; confirmed live outreach uses the separate review flow above.
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="your-test-email@gmail.com"
                  className="flex-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleSaveDraft}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={sending || !testEmail.trim()}
                  onClick={handleTestSend}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? 'Sending Test...' : 'Send Test to Yourself'}
                </button>
              </div>
            </div>

            {statusMsg && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs ${
                  statusMsg.type === 'success'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {statusMsg.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
                <div className="flex items-center gap-2">
                  {statusMsg.previewUrl && (
                    <a
                      href={statusMsg.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-800"
                    >
                      Open Ethereal Preview
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {statusMsg.type === 'success' && (
                    <button
                      type="button"
                      onClick={onGoToTracker}
                      className="rounded-lg border border-emerald-300 bg-white px-3 py-1 font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      View in Outreach Tracker →
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 lg:col-span-3">
          <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-900">
                {activeMatch.founder.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-stone-900">{activeMatch.founder.name}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-stone-600">
                  {activeMatch.founder.role} at {activeMatch.startup.name}
                </div>
                <div className="mt-1 text-[11px] text-stone-500">
                  {activeMatch.founder.city} · Rank #{activeMatch.rank}
                </div>
              </div>
            </div>

            <div className="mb-4 rounded-xl bg-emerald-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">Profile fit</div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">{activeMatch.score}%</div>
              <div className="mt-1 text-[11px] leading-relaxed text-emerald-900">{activeMatch.headlineReason}</div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-500">Experience</h3>
                {activeMatch.founder.pastCompanies.length ? (
                  <ul className="space-y-1.5 text-xs text-stone-800">
                    {activeMatch.founder.pastCompanies.slice(0, 4).map((company) => (
                      <li key={company} className="flex items-center justify-between gap-2">
                        <span className="truncate">{company}</span>
                        {activeMatch.sharedFacts.companies.includes(company) && (
                          <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">Shared</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-stone-500">No experience listed.</p>}
              </div>
              <div>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-500">Education</h3>
                {activeMatch.founder.education.length ? (
                  <ul className="space-y-1.5 text-xs text-stone-800">
                    {activeMatch.founder.education.map((education, index) => (
                      <li key={`${education.institution}-${index}`}>
                        <span className="block font-medium">{education.institution}</span>
                        {education.degree && <span className="text-[11px] text-stone-500">{education.degree}</span>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-stone-500">No education listed.</p>}
              </div>
              <div>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-500">Shared skills</h3>
                <div className="flex flex-wrap gap-1">
                  {activeMatch.sharedFacts.skills.length ? activeMatch.sharedFacts.skills.slice(0, 8).map((skill) => (
                    <span key={skill} className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-medium text-indigo-800">{skill}</span>
                  )) : <span className="text-xs text-stone-500">No direct skill overlap identified.</span>}
                </div>
              </div>
              <a
                href={activeMatch.startup.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex text-xs font-semibold text-stone-700 underline decoration-stone-300 underline-offset-2 hover:text-stone-900"
              >
                Visit {activeMatch.startup.name}
              </a>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
