import {
  EmailTone,
  GeneratedEmail,
  GroundedFactPill,
  RankedMatch,
  UserProfile,
} from '../../shared/types.js';

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function firstName(fullName: string): string {
  return fullName.replace(/^(dr\.?|prof\.?)\s+/i, '').trim().split(/\s+/)[0] || fullName;
}

function buildDeterministicEmail(
  profile: UserProfile,
  match: RankedMatch,
  tone: EmailTone,
): { subject: string; body: string; groundedFacts: GroundedFactPill[] } {
  const { founder, startup, sharedFacts } = match;
  const fFirst = firstName(founder.name);
  const uName = profile.name || 'Candidate';
  const uRole = profile.currentRole || profile.targetRoles[0] || 'Full-Stack & AI Engineer';
  const groundedFacts: GroundedFactPill[] = [];

  // Build authentic hook strictly from real overlaps (never hallucinated)
  let hookLine = '';
  if (sharedFacts.education.length > 0 && !sharedFacts.education[0].startsWith('IIT Alumni')) {
    const school = sharedFacts.education[0];
    hookLine = `Fellow ${school} alum here — I’ve been following what you’re building at ${startup.name}.`;
    groundedFacts.push({ source: 'user_education', text: `Shared education: ${school}` });
  } else if (sharedFacts.companies.length > 0) {
    const company = sharedFacts.companies[0];
    hookLine = `I saw your journey from ${company} to building ${startup.name} — as someone who also worked at ${company}, your transition really stood out.`;
    groundedFacts.push({ source: 'user_company', text: `Shared company: ${company}` });
  } else if (sharedFacts.education.length > 0) {
    hookLine = `Fellow IITian here — I’ve been closely following ${startup.name}’s work in ${startup.sector}.`;
    groundedFacts.push({ source: 'user_education', text: sharedFacts.education[0] });
  } else {
    hookLine = `I’ve been closely following ${startup.name}’s push in ${startup.tagline.replace(/\.$/, '').toLowerCase()}.`;
  }

  groundedFacts.push({ source: 'startup_focus', text: `${startup.name}: ${startup.sector} (${startup.city})` });

  // Build proof line from real user skills / background
  const topSkills = sharedFacts.skills.length > 0 ? sharedFacts.skills.slice(0, 3) : profile.skills.slice(0, 3);
  const skillPhrase = topSkills.length > 0 ? topSkills.join(', ') : 'full-stack product engineering';
  topSkills.forEach((sk) => groundedFacts.push({ source: 'user_skill', text: sk }));

  const bgBits: string[] = [];
  if (profile.education[0]) {
    bgBits.push(profile.education[0]);
    if (!groundedFacts.some((g) => g.source === 'user_education')) {
      groundedFacts.push({ source: 'user_education', text: profile.education[0] });
    }
  }
  if (profile.pastCompanies[0]) {
    bgBits.push(`previously at ${profile.pastCompanies[0]}`);
    if (!groundedFacts.some((g) => g.source === 'user_company')) {
      groundedFacts.push({ source: 'user_company', text: profile.pastCompanies[0] });
    }
  }
  const bgSummary = bgBits.length > 0 ? ` (${bgBits.join(', ')})` : '';

  const targetRole = profile.targetRoles[0] || startup.hiringRoles[0] || 'Product / Full-Stack Engineer';
  const whySnippet =
    profile.whyStartups?.trim()
      ? profile.whyStartups.trim().replace(/\.$/, '')
      : `shipping zero-to-one products where ${skillPhrase} directly moves the needle`;

  if (tone === 'concise_direct') {
    const subject =
      sharedFacts.education.length > 0 && !sharedFacts.education[0].startsWith('IIT Alumni')
        ? `${sharedFacts.education[0]} alum · ${skillPhrase.split(',')[0]} @ ${startup.name}?`
        : `${uRole} interested in ${startup.name}`;

    const body = [
      `Hi ${fFirst},`,
      '',
      `${hookLine}`,
      '',
      `I’m ${uName}${bgSummary}, working hands-on with ${skillPhrase}. ${startup.name}’s focus on ${startup.techStack.slice(0, 2).join(' + ')} aligns closely with what I love building.`,
      '',
      `Would love to share a quick note on how I could contribute as a ${targetRole} — open to a brief 15-min chat next week?`,
      '',
      `Best,`,
      `${uName}`,
    ].join('\n');

    return { subject, body, groundedFacts };
  }

  if (tone === 'builder_pitch') {
    const subject = `Building with ${topSkills[0] || 'AI'} — quick idea for ${startup.name}`;
    const body = [
      `Hi ${fFirst},`,
      '',
      `${hookLine} Your background (${founder.bio.split(';')[0]}) resonates a lot with how I like to work.`,
      '',
      `I’m ${uName}${bgSummary}, currently focused on ${whySnippet}. Using ${skillPhrase}, I’d love to help ${startup.name} ship faster on ${startup.hiringRoles[0] || 'core product workflows'}.`,
      '',
      `If you’re open to it, I’d be glad to send over 2 concrete product/engineering ideas for ${startup.name} or hop on a 15-min intro call.`,
      '',
      `Best,`,
      `${uName}`,
    ].join('\n');

    groundedFacts.push({ source: 'founder_bio', text: founder.role });
    return { subject, body, groundedFacts };
  }

  // Default: warm_common_ground (Mapped signature style)
  const subject =
    sharedFacts.companies[0]
      ? `Ex-${sharedFacts.companies[0]} · Quick question about ${startup.name}`
      : sharedFacts.education[0]
        ? `${sharedFacts.education[0]} → ${startup.name} (15-min chat?)`
        : `Quick hello from a ${uRole} following ${startup.name}`;

  const body = [
    `Hi ${fFirst},`,
    '',
    `${hookLine}`,
    '',
    `I’m ${uName}${bgSummary}, and I’ve been building with ${skillPhrase} — drawn to ${whySnippet}. ${startup.whyWorkHere}`,
    '',
    `I know your inbox is busy, so I’ll keep this brief: would you be open to a quick 15-minute chat about ${startup.name} and how someone with my background could add value as a ${targetRole}?`,
    '',
    `Warm regards,`,
    `${uName}`,
  ].join('\n');

  groundedFacts.push({ source: 'founder_bio', text: founder.whyApproachable });
  return { subject, body, groundedFacts };
}

async function tryLocalOllamaPolish(
  subject: string,
  body: string,
  profile: UserProfile,
  match: RankedMatch,
): Promise<{ subject: string; body: string; model: string } | null> {
  const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  const ollamaModel = process.env.OLLAMA_MODEL || 'llama3.2';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    const prompt = [
      'Tighten and humanize this cold email to under 115 words.',
      'CRITICAL: Keep every fact strictly true to the provided draft. Do NOT invent new companies, schools, metrics, or projects.',
      `Candidate: ${profile.name}, Education: ${profile.education.join(', ')}, Skills: ${profile.skills.join(', ')}`,
      `Recipient: ${match.founder.name} (${match.founder.role} at ${match.startup.name})`,
      `Subject: ${subject}`,
      `Body:\n${body}`,
      'Return JSON only: {"subject":"...","body":"..."}',
    ].join('\n');

    const res = await fetch(`${ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: ollamaModel, prompt, stream: false, format: 'json' }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    if (!data.response) return null;

    const parsed = JSON.parse(data.response) as { subject?: string; body?: string };
    if (parsed.subject && parsed.body) {
      return { subject: parsed.subject, body: parsed.body, model: `ollama:${ollamaModel}` };
    }
    return null;
  } catch {
    return null;
  }
}

export async function generatePersonalizedEmail(
  profile: UserProfile,
  match: RankedMatch,
  tone: EmailTone = 'warm_common_ground',
  useLocalOllama = false,
): Promise<GeneratedEmail> {
  const deterministic = buildDeterministicEmail(profile, match, tone);
  let finalSubject = deterministic.subject;
  let finalBody = deterministic.body;
  let usedModel = 'grounded-nlg-v1 (zero-API-key deterministic)';

  if (useLocalOllama) {
    const polished = await tryLocalOllamaPolish(finalSubject, finalBody, profile, match);
    if (polished) {
      finalSubject = polished.subject;
      finalBody = polished.body;
      usedModel = polished.model;
    }
  }

  return {
    founderId: match.founder.id,
    startupId: match.startup.id,
    tone,
    subject: finalSubject,
    body: finalBody,
    wordCount: countWords(finalBody),
    usedModel,
    groundedFacts: deterministic.groundedFacts,
  };
}
