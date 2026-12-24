import { AiLanguage, runAiTask } from './ai-gateway.service.js';

interface PathwayItem {
  stage: string;
  title: string;
  organization: string;
  eligibility: string;
  sourceUrl: string;
  lastReviewed: string;
}

const PATHWAYS_BY_SPORT: Record<string, PathwayItem[]> = {
  cricket: [
    {
      stage: 'District / Age-Group',
      title: 'TNCA District & City League Age-Group Trials (U14 / U16 / U19)',
      organization: 'Tamil Nadu Cricket Association (TNCA)',
      eligibility: 'Registered club/school player meeting age cutoff & birth verification',
      sourceUrl: 'https://www.tnca.cricket',
      lastReviewed: '2026-12-01',
    },
    {
      stage: 'State / Scholarship',
      title: 'SDAT Sports Hostels & Excellence Centres',
      organization: 'Sports Development Authority of Tamil Nadu (SDAT)',
      eligibility: 'State-level / school games performance & selection trial',
      sourceUrl: 'https://sdat.tn.gov.in',
      lastReviewed: '2026-12-01',
    },
  ],
  football: [
    {
      stage: 'District / Youth League',
      title: 'TFA / AIFF Sub-Junior & Junior Youth Leagues',
      organization: 'Tamil Nadu Football Association / AIFF',
      eligibility: 'Club registration with CRS ID & age verification',
      sourceUrl: 'https://www.the-aiff.com',
      lastReviewed: '2026-12-01',
    },
    {
      stage: 'State / Academy',
      title: 'SDAT Excellence Centres & State Selection Camps',
      organization: 'SDAT',
      eligibility: 'District/state tournament representation',
      sourceUrl: 'https://sdat.tn.gov.in',
      lastReviewed: '2026-12-01',
    },
  ],
  kabaddi: [
    {
      stage: 'District / State',
      title: 'Tamil Nadu Amateur Kabaddi Association District Championships',
      organization: 'TNAKA / AKFI',
      eligibility: 'District affiliation & weight/age class compliance',
      sourceUrl: 'https://www.indiankabaddi.org',
      lastReviewed: '2026-12-01',
    },
  ],
  badminton: [
    {
      stage: 'Ranking / State',
      title: 'TNBA State Ranking & BAI ID Tournaments',
      organization: 'Tamil Nadu Badminton Association / BAI',
      eligibility: 'Active BAI/TNBA Player ID',
      sourceUrl: 'https://www.badmintonindia.org',
      lastReviewed: '2026-12-01',
    },
  ],
  basketball: [
    {
      stage: 'District / State',
      title: 'TNBA District & State Inter-District Championships',
      organization: 'Tamil Nadu Basketball Association / BFI',
      eligibility: 'District registration & age proof',
      sourceUrl: 'https://www.basketballfederationindia.org',
      lastReviewed: '2026-12-01',
    },
  ],
  volleyball: [
    {
      stage: 'District / State',
      title: 'TNSVA State Championships & SDAT Youth Pathway',
      organization: 'SDAT / State Volleyball Association',
      eligibility: 'School/club/district nomination',
      sourceUrl: 'https://sdat.tn.gov.in',
      lastReviewed: '2026-12-01',
    },
  ],
  tennis: [
    {
      stage: 'National Ranking',
      title: 'TNTA / AITA Junior & Open Ranking Series',
      organization: 'TNTA / All India Tennis Association',
      eligibility: 'Valid AITA registration number',
      sourceUrl: 'https://www.aitatennis.com',
      lastReviewed: '2026-12-01',
    },
  ],
};

export async function getCareerPathways(
  input: { sport: string; isMinor?: boolean; lang?: AiLanguage },
  actor?: { userId?: string | null; role?: string }
) {
  const sport = String(input.sport || 'Cricket').trim();
  const key = sport.toLowerCase();
  const lang: AiLanguage = input.lang || 'en';

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'CAREER_ADVISOR',
    lang,
    cacheKeySeed: `career:${key}:${Boolean(input.isMinor)}`,
    resourceType: 'CAREER_ADVISOR',
    sources: (PATHWAYS_BY_SPORT[key] || PATHWAYS_BY_SPORT.cricket).map((p) => ({
      type: 'OFFICIAL_PATHWAY_SOURCE',
      id: p.sourceUrl,
      label: `${p.organization} (reviewed ${p.lastReviewed})`,
    })),
    deterministicFn: () => {
      const items = PATHWAYS_BY_SPORT[key] || [
        {
          stage: 'State Pathway',
          title: `SDAT Multi-Sport Scholarship & Selection Trials (${sport})`,
          organization: 'Sports Development Authority of Tamil Nadu (SDAT)',
          eligibility: 'Verify current notification dates & eligibility directly on official portal',
          sourceUrl: 'https://sdat.tn.gov.in',
          lastReviewed: '2026-12-01',
        },
      ];

      const disclaimerEn = input.isMinor
        ? 'Informational pathway only — never guarantees selection, admission, or income. For minors, always discuss trials and travel with a parent/guardian and coach.'
        : 'Informational pathway only — never guarantees selection, admission, or income. Always verify latest trial dates directly with the official federation.';
      const disclaimerTa = input.isMinor
        ? 'இது தகவல் வழிகாட்டுதல் மட்டுமே — தேர்வு அல்லது சேர்க்கை உறுதி அல்ல. சிறார்களுக்கு பெற்றோர்/பயிற்சியாளர் ஆலோசனை அவசியம்.'
        : 'இது தகவல் வழிகாட்டுதல் மட்டுமே — சமீபத்திய தேர்வு தேதிகளை அதிகாரப்பூர்வ இணையதளத்தில் சரிபார்க்கவும்.';
      const disclaimerTg = 'Idhu information mattum dhaan — selection guarantee kidaiyaadhu. Official site-la latest dates check pannunga; minors parents & coach kitta discuss pannunga.';

      return {
        sport,
        guaranteesSelection: false,
        lastReviewed: '2026-12-01',
        disclaimer: lang === 'ta' ? disclaimerTa : lang === 'tanglish' ? disclaimerTg : disclaimerEn,
        pathways: items,
      };
    },
  });
}
