import {
  FounderRecord,
  MatchSignal,
  RankedMatch,
  StartupRecord,
  UserProfile,
} from '../../shared/types.js';
import { INDIAN_FOUNDERS, INDIAN_STARTUPS } from '../data/startups.js';
import { formatFounderEmailGuess } from './emailVerifier.js';

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeSchool(school: string): string {
  const s = normalizeToken(school);
  if (s.includes('iit bombay') || s === 'iitb') return 'iit bombay';
  if (s.includes('iit delhi') || s === 'iitd') return 'iit delhi';
  if (s.includes('iit madras') || s === 'iitm') return 'iit madras';
  if (s.includes('iit kharagpur') || s === 'iitkgp') return 'iit kharagpur';
  if (s.includes('iit roorkee') || s === 'iitr') return 'iit roorkee';
  if (s.includes('iit bhu') || s.includes('varanasi')) return 'iit bhu';
  if (s.includes('bits pilani') || s.startsWith('bits ')) return 'bits pilani';
  if (s.includes('anna university') || s.includes('ceg')) return 'anna university';
  if (s.includes('iim bangalore') || s === 'iimb') return 'iim bangalore';
  if (s.includes('pes university') || s === 'pesit') return 'pes university';
  if (s.includes('berkeley')) return 'uc berkeley';
  if (s.includes('stanford')) return 'stanford';
  if (s.includes('cmu') || s.includes('carnegie mellon')) return 'cmu';
  return s;
}

function isIIT(norm: string): boolean {
  return norm.startsWith('iit ');
}

function matchStrings(userList: string[], targetList: string[]): string[] {
  const matched: string[] = [];
  const normTargets = targetList.map((t) => ({ raw: t, norm: normalizeToken(t) }));

  for (const item of userList) {
    const uNorm = normalizeToken(item);
    if (!uNorm) continue;
    const hit = normTargets.find(
      (t) => t.norm === uNorm || t.norm.includes(uNorm) || uNorm.includes(t.norm),
    );
    if (hit && !matched.includes(hit.raw)) {
      matched.push(hit.raw);
    }
  }
  return matched;
}

export function rankFoundersForProfile(profile: UserProfile): RankedMatch[] {
  const startupMap = new Map<string, StartupRecord>(INDIAN_STARTUPS.map((s) => [s.id, s]));
  const userSchoolsNorm = profile.education.map(normalizeSchool).filter(Boolean);

  const scored: Omit<RankedMatch, 'rank'>[] = [];

  for (const founder of INDIAN_FOUNDERS) {
    const startup = startupMap.get(founder.startupId);
    if (!startup) continue;

    const signals: MatchSignal[] = [];
    const sharedEducation: string[] = [];

    // 1. Alma Mater Signal (up to 30 pts)
    const founderSchools = founder.education.map((e) => ({
      display: e.institution,
      norm: e.normalizedInstitution || normalizeSchool(e.institution),
    }));

    let exactSchoolHit = false;
    for (const uSchool of userSchoolsNorm) {
      const exact = founderSchools.find((fs) => fs.norm === uSchool);
      if (exact) {
        exactSchoolHit = true;
        sharedEducation.push(exact.display);
      }
    }

    if (exactSchoolHit) {
      signals.push({
        category: 'alma_mater',
        label: 'Shared Alma Mater',
        detail: `Both you and ${founder.name.split(' ')[0]} studied at ${sharedEducation[0]}.`,
        points: 30,
      });
    } else if (
      userSchoolsNorm.some(isIIT) &&
      founderSchools.some((fs) => isIIT(fs.norm))
    ) {
      const fIIT = founderSchools.find((fs) => isIIT(fs.norm))!.display;
      sharedEducation.push(`IIT Alumni Network (${fIIT})`);
      signals.push({
        category: 'alma_mater',
        label: 'IIT Alumni Network',
        detail: `Shared IIT engineering background (${fIIT}).`,
        points: 14,
      });
    }

    // 2. Past Company Overlap (up to 25 pts)
    const sharedCompanies = matchStrings(profile.pastCompanies, founder.pastCompanies);
    if (sharedCompanies.length > 0) {
      signals.push({
        category: 'past_company',
        label: 'Shared Past Company',
        detail: `Common experience at ${sharedCompanies.join(', ')}.`,
        points: Math.min(25, 18 + (sharedCompanies.length - 1) * 5),
      });
    }

    // 3. Skill & Stack Overlap (up to 24 pts)
    const combinedTargetSkills = Array.from(new Set([...founder.skills, ...startup.techStack]));
    const sharedSkills = matchStrings(profile.skills, combinedTargetSkills);
    if (sharedSkills.length > 0) {
      signals.push({
        category: 'skills',
        label: `${sharedSkills.length} Shared Skill${sharedSkills.length > 1 ? 's' : ''}`,
        detail: `Your ${sharedSkills.slice(0, 4).join(', ')} matches ${startup.name}'s stack.`,
        points: Math.min(24, sharedSkills.length * 6),
      });
    }

    // 4. Domain & Interest Alignment (up to 15 pts)
    const targetInterests = Array.from(new Set([...founder.interests, startup.sector]));
    const sharedInterests = matchStrings(profile.interests, targetInterests);
    if (sharedInterests.length > 0) {
      signals.push({
        category: 'domain_interest',
        label: 'Domain Alignment',
        detail: `Aligned on ${sharedInterests.slice(0, 2).join(' & ')}.`,
        points: Math.min(15, 9 + (sharedInterests.length - 1) * 4),
      });
    }

    // 5. City, Stage & Target Role Fit (up to 12 pts)
    let fitPoints = 0;
    const fitParts: string[] = [];
    if (
      profile.preferredCities.length === 0 ||
      profile.preferredCities.some((c) => normalizeToken(c) === normalizeToken(startup.city)) ||
      normalizeToken(profile.city) === normalizeToken(startup.city)
    ) {
      fitPoints += 5;
      fitParts.push(`${startup.city} hub`);
    }
    if (
      profile.preferredStages.length === 0 ||
      profile.preferredStages.includes(startup.stage)
    ) {
      fitPoints += 4;
      fitParts.push(`${startup.stage} stage`);
    }
    if (
      profile.targetRoles.length > 0 &&
      matchStrings(profile.targetRoles, startup.hiringRoles).length > 0
    ) {
      fitPoints += 3;
      fitParts.push('active hiring role match');
    }
    if (fitPoints > 0) {
      signals.push({
        category: 'role_city_fit',
        label: 'Location & Stage Fit',
        detail: `Matches your preferences (${fitParts.join(', ')}).`,
        points: fitPoints,
      });
    }

    // Base editorial relevance floor for high-signal startups when profile is sparse
    const rawScore = signals.reduce((acc, s) => acc + s.points, 0);
    const normalizedScore = Math.min(99, Math.max(18, rawScore + 8));

    // Craft crisp headline reason ordered by strongest signal
    const topSignals = [...signals].sort((a, b) => b.points - a.points);
    const headlineReason =
      topSignals.length > 0
        ? topSignals
            .slice(0, 2)
            .map((s) => s.detail.replace(/\.$/, ''))
            .join(' · ')
        : `High-growth ${startup.sector} team in ${startup.city} (${startup.stage}).`;

    scored.push({
      founder,
      startup,
      score: normalizedScore,
      headlineReason,
      signals: topSignals,
      sharedFacts: {
        education: sharedEducation,
        companies: sharedCompanies,
        skills: sharedSkills,
        interests: sharedInterests,
      },
      emailPatternGuess: formatFounderEmailGuess(founder),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.startup.name.localeCompare(b.startup.name));

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
