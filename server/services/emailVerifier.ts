import dns from 'node:dns/promises';
import { EmailCandidateResult, EmailVerificationReport, FounderRecord } from '../../shared/types.js';

function cleanNameParts(fullName: string): { first: string; last: string } {
  const cleaned = fullName
    .replace(/^(dr\.?|prof\.?|mr\.?|ms\.?|mrs\.?)\s+/i, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const first = cleaned[0] || 'founder';
  const last = cleaned.length > 1 ? cleaned[cleaned.length - 1] : '';
  return { first, last };
}

export function formatFounderEmailGuess(founder: FounderRecord): string {
  const { first, last } = cleanNameParts(founder.name);
  const domain = founder.emailDomain;

  switch (founder.likelyPattern) {
    case 'first.last@domain':
      return last ? `${first}.${last}@${domain}` : `${first}@${domain}`;
    case 'f.last@domain':
      return last ? `${first[0]}.${last}@${domain}` : `${first}@${domain}`;
    case 'firstlast@domain':
      return last ? `${first}${last}@${domain}` : `${first}@${domain}`;
    case 'first@domain':
    default:
      return `${first}@${domain}`;
  }
}

export function generateEmailCandidates(founderName: string, domain: string, preferredPattern?: FounderRecord['likelyPattern']): EmailCandidateResult[] {
  const { first, last } = cleanNameParts(founderName);
  const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

  const candidates: EmailCandidateResult[] = [
    {
      candidate: `${first}@${cleanDomain}`,
      pattern: 'first@domain',
      likelihood: preferredPattern === 'first@domain' || !last ? 'High' : 'Medium',
      rationale: 'Most common pattern for early-stage Indian startup founders (Seed–Series B).',
    },
  ];

  if (last) {
    candidates.push(
      {
        candidate: `${first}.${last}@${cleanDomain}`,
        pattern: 'first.last@domain',
        likelihood: preferredPattern === 'first.last@domain' ? 'High' : 'Medium',
        rationale: 'Standard pattern once teams scale past ~100 employees or adopt Google Workspace defaults.',
      },
      {
        candidate: `${first[0]}${last}@${cleanDomain}`,
        pattern: 'flast@domain',
        likelihood: 'Low',
        rationale: 'Secondary fallback used when first-name collisions occur.',
      },
      {
        candidate: `${first}${last}@${cleanDomain}`,
        pattern: 'firstlast@domain',
        likelihood: preferredPattern === 'firstlast@domain' ? 'High' : 'Low',
        rationale: 'Occasional pattern at mid-size tech companies.',
      },
    );
  }

  return candidates.sort((a, b) => {
    const rank = { High: 0, Medium: 1, Low: 2 };
    return rank[a.likelihood] - rank[b.likelihood];
  });
}

function detectMailProvider(mxHosts: string[]): string {
  const joined = mxHosts.join(' ').toLowerCase();
  if (joined.includes('google') || joined.includes('gmail') || joined.includes('aspmx')) return 'Google Workspace';
  if (joined.includes('outlook') || joined.includes('protection.outlook')) return 'Microsoft 365';
  if (joined.includes('zoho')) return 'Zoho Mail';
  if (joined.includes('protonmail')) return 'Proton Mail';
  if (joined.includes('mimecast') || joined.includes('barracuda') || joined.includes('pphosted')) return 'Enterprise Gateway';
  return mxHosts.length > 0 ? 'Custom / Self-hosted MX' : 'Unknown (No MX)';
}

export async function verifyDomainAndCandidates(
  founderName: string,
  domainInput: string,
  preferredPattern?: FounderRecord['likelyPattern'],
): Promise<EmailVerificationReport> {
  const domain = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  const syntaxValid = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain);
  const candidates = generateEmailCandidates(founderName, domain, preferredPattern);

  let mxRecords: { exchange: string; priority: number }[] = [];
  let mxFound = false;
  let spfPresent = false;

  if (syntaxValid) {
    try {
      const mx = await Promise.race([
        dns.resolveMx(domain),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), 3500)),
      ]);
      mxRecords = mx
        .map((m) => ({ exchange: m.exchange.toLowerCase(), priority: m.priority }))
        .sort((a, b) => a.priority - b.priority);
      mxFound = mxRecords.length > 0;
    } catch {
      mxRecords = [];
      mxFound = false;
    }

    try {
      const txt = await Promise.race([
        dns.resolveTxt(domain),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('TXT timeout')), 2500)),
      ]);
      spfPresent = txt.some((parts) => parts.join('').toLowerCase().includes('v=spf1'));
    } catch {
      spfPresent = false;
    }
  }

  const mailProvider = detectMailProvider(mxRecords.map((m) => m.exchange));

  return {
    domain,
    founderName,
    syntaxValid,
    mxFound,
    mxRecords,
    mailProvider,
    spfPresent,
    candidates,
    recommendedCandidate: candidates[0]?.candidate || `${domain}`,
    safetyNote:
      'Safe Assignment Mode: DNS MX + SPF checks run locally at $0 cost without sending unsolicited SMTP probes or emailing real founders.',
    estimatedCostPer1000: {
      diyDnsSmtp: '$0.00 - $1.50 / 1,000 founders (Node DNS MX + selective RCPT TO + free catch-all heuristic)',
      hybridEnrichment: '$8 - $18 / 1,000 founders (DNS filter first, paid verifier API only on ambiguous domains)',
      commercialApi: '$35 - $90 / 1,000 founders (Apollo / Hunter / Clearbit direct credits)',
    },
  };
}
