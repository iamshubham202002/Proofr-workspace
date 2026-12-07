import { sendOutreachEmail } from './mailer.js';
import { patchOutreachStatus, readState } from './store.js';

let processing = false;

export async function processDueOutreach(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    const state = await readState();
    const now = Date.now();
    for (const record of state.outreach) {
      if (
        record.status === 'Sending'
        && record.scheduledAt
        && now - Date.parse(record.updatedAt) > 5 * 60 * 1000
      ) {
        await patchOutreachStatus(record.id, {
          status: 'Failed',
          failureReason: 'The server restarted while delivery was in progress; check the mailbox before retrying.',
          notes: 'Delivery outcome is unknown after a server interruption. Check the sender mailbox before retrying.',
        });
        continue;
      }
      if (record.status !== 'Scheduled' || !record.scheduledAt || Date.parse(record.scheduledAt) > now) continue;

      await patchOutreachStatus(record.id, {
        status: 'Sending',
        notes: `SMTP delivery started at ${new Date().toISOString()}.`,
      });

      try {
        if (!record.recipientEmail) throw new Error('Scheduled recipient email is missing.');
        const result = await sendOutreachEmail({
          toEmail: record.recipientEmail,
          subject: record.subject,
          body: record.body,
          senderName: state.profile.name,
        });
        const sentAt = new Date().toISOString();
        await patchOutreachStatus(record.id, {
          status: result.simulated ? 'Demo Sent' : 'Sent',
          sentAt,
          messageId: result.messageId,
          notes: result.simulated
            ? `Demo mode: scheduled email delivery simulated at ${sentAt}; no email was sent.`
            : `SMTP accepted the message at ${sentAt}. This does not confirm final delivery.`,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'SMTP delivery failed.';
        await patchOutreachStatus(record.id, {
          status: 'Failed',
          failureReason: reason,
          notes: `SMTP delivery failed: ${reason}`,
        });
      }
    }
  } finally {
    processing = false;
  }
}
