/**
 * Real job sources — Greenhouse, Lever, and Ashby expose public job board APIs
 * for companies that use them. RemoteOK exposes a public JSON feed of remote jobs.
 * We deliberately do NOT scrape LinkedIn / Indeed / Naukri — they block scraping
 * and it violates their Terms of Service.
 */

export type RawJob = {
  source: 'greenhouse' | 'lever' | 'ashby' | 'remoteok';
  company: string;
  role: string;
  location: string;
  apply_url: string;
  description: string;
};

// Curated list of company board tokens. Add more as you discover them —
// find a company's token from their careers page URL, e.g.
// boards.greenhouse.io/stripe -> token is "stripe"
const GREENHOUSE_COMPANIES = ['stripe', 'notion', 'figma', 'airbnb', 'coinbase', 'gitlab'];
const LEVER_COMPANIES = ['netflix', 'shopify', 'plaid'];
const ASHBY_COMPANIES = ['ramp', 'linear', 'vercel'];

async function safeFetchJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'AIJobAgent/1.0' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchGreenhouse(company: string): Promise<RawJob[]> {
  const data = await safeFetchJson(`https://boards-api.greenhouse.io/v1/boards/${company}/jobs`);
  if (!data?.jobs) return [];
  return data.jobs.map((j: any) => ({
    source: 'greenhouse' as const,
    company,
    role: j.title,
    location: j.location?.name || 'Not specified',
    apply_url: j.absolute_url,
    description: (j.content || '').replace(/<[^>]+>/g, '').slice(0, 500),
  }));
}

async function fetchLever(company: string): Promise<RawJob[]> {
  const data = await safeFetchJson(`https://api.lever.co/v0/postings/${company}?mode=json`);
  if (!Array.isArray(data)) return [];
  return data.map((j: any) => ({
    source: 'lever' as const,
    company,
    role: j.text,
    location: j.categories?.location || 'Not specified',
    apply_url: j.hostedUrl,
    description: (j.descriptionPlain || '').slice(0, 500),
  }));
}

async function fetchAshby(company: string): Promise<RawJob[]> {
  const data = await safeFetchJson(`https://api.ashbyhq.com/posting-api/job-board/${company}`);
  if (!data?.jobs) return [];
  return data.jobs.map((j: any) => ({
    source: 'ashby' as const,
    company,
    role: j.title,
    location: j.location || 'Not specified',
    apply_url: j.jobUrl,
    description: (j.descriptionPlain || '').slice(0, 500),
  }));
}

async function fetchRemoteOK(keywords: string[]): Promise<RawJob[]> {
  const data = await safeFetchJson('https://remoteok.com/api');
  if (!Array.isArray(data)) return [];
  const lowerKeywords = keywords.map((k) => k.toLowerCase());
  return data
    .filter((j: any) => j.position && j.company)
    .filter((j: any) => {
      if (lowerKeywords.length === 0) return true;
      const haystack = `${j.position} ${(j.tags || []).join(' ')}`.toLowerCase();
      return lowerKeywords.some((k) => haystack.includes(k));
    })
    .slice(0, 15)
    .map((j: any) => ({
      source: 'remoteok' as const,
      company: j.company,
      role: j.position,
      location: 'Remote',
      apply_url: j.url,
      description: (j.description || '').replace(/<[^>]+>/g, '').slice(0, 500),
    }));
}

/**
 * Fetches real, live jobs across all sources filtered loosely by the
 * candidate's skills/role keywords. Runs sources in parallel and never throws —
 * a single dead source just contributes zero jobs instead of failing the scan.
 */
export async function fetchRealJobs(keywords: string[]): Promise<RawJob[]> {
  const results = await Promise.allSettled([
    ...GREENHOUSE_COMPANIES.map(fetchGreenhouse),
    ...LEVER_COMPANIES.map(fetchLever),
    ...ASHBY_COMPANIES.map(fetchAshby),
    fetchRemoteOK(keywords),
  ]);

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') jobs.push(...r.value);
  }

  // Loose keyword filter on company-board sources (Greenhouse/Lever/Ashby return
  // ALL of a company's open roles, so we narrow to ones matching the profile)
  if (keywords.length === 0) return jobs.slice(0, 40);
  const lowerKeywords = keywords.map((k) => k.toLowerCase());
  const filtered = jobs.filter((j) => {
    if (j.source === 'remoteok') return true; // already filtered above
    const haystack = `${j.role} ${j.description}`.toLowerCase();
    return lowerKeywords.some((k) => haystack.includes(k));
  });

  return filtered.slice(0, 40);
}
