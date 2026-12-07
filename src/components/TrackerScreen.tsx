import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  ExternalLink,
  Mail,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { OutreachRecord, OutreachStatus } from '../../shared/types';
import { deleteOutreachRecord, updateOutreachRecord } from '../api';

interface TrackerScreenProps {
  outreach: OutreachRecord[];
  onOutreachUpdated: (next: OutreachRecord[]) => void;
  onReopenComposer: (founderId: string) => void;
  onFindPeople: () => void;
}

const STATUSES: OutreachStatus[] = [
  'Drafted',
  'Scheduled',
  'Sending',
  'Sent',
  'Demo Sent',
  'Failed',
  'Bounced',
  'Test Sent',
  'Replied',
  'Coffee Chat',
  'Follow-up Due',
  'Archived',
];

const STATUS_STYLE: Record<OutreachStatus, string> = {
  Drafted: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
  Scheduled: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200',
  Sending: 'bg-violet-50 text-violet-800 ring-1 ring-violet-200',
  Sent: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  'Demo Sent': 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200',
  Failed: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
  Bounced: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200',
  'Test Sent': 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  Replied: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  'Coffee Chat': 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  'Follow-up Due': 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
  Archived: 'bg-stone-100 text-stone-400 ring-1 ring-stone-200',
};

export const TrackerScreen: React.FC<TrackerScreenProps> = ({
  outreach,
  onOutreachUpdated,
  onReopenComposer,
  onFindPeople,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | OutreachStatus>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    return {
      total: outreach.length,
      sent: outreach.filter((o) => o.status === 'Sent').length,
      demo: outreach.filter((o) => o.status === 'Demo Sent').length,
      failed: outreach.filter((o) => o.status === 'Failed').length,
      bounced: outreach.filter((o) => o.status === 'Bounced').length,
      replied: outreach.filter((o) => o.status === 'Replied').length,
      chats: outreach.filter((o) => o.status === 'Coffee Chat').length,
    };
  }, [outreach]);

  const filtered = useMemo(() => {
    if (filterStatus === 'ALL') return outreach;
    return outreach.filter((o) => o.status === filterStatus);
  }, [outreach, filterStatus]);

  const handleStatusChange = async (id: string, status: OutreachStatus) => {
    const res = await updateOutreachRecord(id, { status });
    onOutreachUpdated(res.outreach);
  };

  const handleNotesSave = async (id: string, notes: string) => {
    const res = await updateOutreachRecord(id, { notes });
    onOutreachUpdated(res.outreach);
  };

  const handleDelete = async (id: string) => {
    const res = await deleteOutreachRecord(id);
    onOutreachUpdated(res.outreach);
  };

  return (
    <div className="space-y-5">
      {/* Header + Stats */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs lg:flex-row lg:items-center">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
            <Clock className="h-3.5 w-3.5" />
            Outreach Pipeline & Follow-up Log
          </div>
          <h2 className="font-serif-display text-3xl tracking-tight text-stone-900">
            Track outreach
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Track SMTP acceptance and failures, review scheduled Calendar entries, and manually log replies or later bounces.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-7">
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Tracked</div>
            <div className="text-lg font-bold text-stone-900">{stats.total}</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-emerald-700">SMTP accepted</div>
            <div className="text-lg font-bold text-emerald-900">{stats.sent}</div>
          </div>
          <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-cyan-700">Demo only</div>
            <div className="text-lg font-bold text-cyan-900">{stats.demo}</div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-rose-700">SMTP failures</div>
            <div className="text-lg font-bold text-rose-900">{stats.failed}</div>
          </div>
          <div className="rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-orange-700">Bounced · manual</div>
            <div className="text-lg font-bold text-orange-900">{stats.bounced}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-amber-700">Replied</div>
            <div className="text-lg font-bold text-amber-900">{stats.replied}</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-emerald-700">Coffee Chats</div>
            <div className="text-lg font-bold text-emerald-900">{stats.chats}</div>
          </div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterStatus('ALL')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
            filterStatus === 'ALL'
              ? 'bg-stone-900 text-white'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          All ({outreach.length})
        </button>
        {STATUSES.map((st) => {
          const count = outreach.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                filterStatus === st
                  ? 'bg-stone-900 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-600">
            <Mail className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-stone-900">No outreach logged yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-stone-500">
            Pick a ranked founder, review a personalized email, then send, schedule, or safely test it to track outreach here.
          </p>
          <button
            type="button"
            onClick={onFindPeople}
            className="mt-4 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
          >
            Browse Ranked Founders
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-stone-900">
                        {item.founderName}
                      </span>
                      <span className="text-xs text-stone-500">
                        {item.founderRole} · <span className="font-medium text-stone-800">{item.startupName}</span> ({item.startupCity})
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[item.status]}`}>
                        {item.status}
                      </span>
                    </div>

                    <div className="text-xs font-medium text-stone-700">
                      Subject: {item.subject}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500">
                      <span>Match: {item.matchScore}%</span>
                      <span>·</span>
                      <span>
                        {item.sentAt
                          ? `${item.status === 'Test Sent' ? 'Test sent' : item.status === 'Demo Sent' ? 'Simulated (not sent)' : 'SMTP accepted'} for ${item.recipientEmail || item.testRecipientEmail} on ${new Date(item.sentAt).toLocaleString()}`
                          : item.scheduledAt
                            ? `Scheduled for ${new Date(item.scheduledAt).toLocaleString()} · ${item.recipientEmail || item.testRecipientEmail}`
                            : `Drafted ${new Date(item.createdAt).toLocaleString()}`}
                      </span>
                      {item.calendarEventUrl && (
                        <>
                          <span>·</span>
                          <a
                            href={item.calendarEventUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                          >
                            Google Calendar
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </>
                      )}
                      {item.previewUrl && (
                        <>
                          <span>·</span>
                          <a
                            href={item.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                          >
                            Ethereal Email Preview
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value as OutreachStatus)}
                      className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 focus:border-stone-900 focus:outline-none"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : item.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {expanded ? 'Hide Details' : 'Inspect / Notes'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onReopenComposer(item.founderId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <Coffee className="h-3.5 w-3.5" />
                      Follow-up
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-xl border border-stone-200 p-1.5 text-stone-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete outreach entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 grid grid-cols-1 gap-4 border-t border-stone-200 pt-4 md:grid-cols-2">
                    <div>
                      <div className="mb-1.5 text-xs font-semibold text-stone-700">Email Snapshot</div>
                      <pre className="whitespace-pre-wrap rounded-xl border border-stone-200 bg-stone-50 p-3 font-sans text-xs leading-relaxed text-stone-700">
                        {item.body}
                      </pre>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-stone-700">
                        Next-Step Notes (e.g., reply summary, follow-up date)
                      </div>
                      <textarea
                        rows={4}
                        defaultValue={item.notes}
                        onBlur={(e) => handleNotesSave(item.id, e.target.value)}
                        placeholder="Add notes on what happened next (auto-saves on blur)..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-800 focus:border-stone-900 focus:bg-white focus:outline-none"
                      />
                      {item.failureReason && (
                        <p className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-800">
                          Delivery error: {item.failureReason}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Shared Hook: {item.sharedHook}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
