import type { VercelRequest, VercelResponse } from '@vercel/node';
import { generateStructured } from '../../lib/gemini';
import { fetchRealJobs, RawJob } from '../../lib/jobSources';

const SCORE_SCHEMA = {
  type: 'object',
  properties: {
    scores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer' },
          match_score: { type: 'integer' },
          reasoning: { type: 'string' },
        },
        required: ['index', 'match_score', 'reasoning'],
      },
    },
  },
  required: ['scores'],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { profile, existing } = req.body?.data ?? {};
  if (!profile) return res.status(400).json({ error: 'profile required' });

  try {
    const keywords: string[] = [
      ...(profile.skills || []),
      profile.role_type,
      profile.current_title,
    ].filter(Boolean);

    const rawJobs: RawJob[] = await fetchRealJobs(keywords);

    // Drop jobs already in the user's pipeline
    const existingSet = new Set((existing || []).map((s: string) => s.toLowerCase()));
    const newJobs = rawJobs.filter((j) => !existingSet.has(`${j.company} — ${j.role}`.toLowerCase()));

    if (newJobs.length === 0) {
      return res.json({ jobs: [] });
    }

    // Score in one batched structured call instead of one call per job (faster, cheaper, reliable JSON)
    const candidateForScoring = newJobs.slice(0, 12); // cap batch size
    const jobList = candidateForScoring
      .map((j, i) => `${i}. ${j.role} at ${j.company} (${j.location}). Description: ${j.description.slice(0, 200)}`)
      .join('\n');

    const prompt = `Score how well each job matches this candidate, 0-100.
Candidate skills: ${(profile.skills || []).join(', ') || 'Not specified'}
Candidate target role: ${profile.role_type || 'Not specified'}
Candidate experience: ${profile.years_experience || 'Not specified'} years

Jobs:
${jobList}

Return a score and one-sentence reasoning for each job by its index number.`;

    const { scores } = await generateStructured<{
      scores: { index: number; match_score: number; reasoning: string }[];
    }>({ prompt, schema: SCORE_SCHEMA });

    const scoreMap = new Map(scores.map((s) => [s.index, s]));

    const jobs = candidateForScoring
      .map((j, i) => {
        const s = scoreMap.get(i);
        return {
          company: j.company,
          role: j.role,
          type: profile.role_type || 'Full-time',
          location: j.location,
          match_score: s?.match_score ?? 70,
          description: j.description,
          reasoning: s?.reasoning ?? 'Matches your general profile.',
          apply_url: j.apply_url,
        };
      })
      .sort((a, b) => b.match_score - a.match_score);

    res.json({ jobs });
  } catch (err) {
    console.error('Scan error:', err);
    res.status(500).json({ error: 'Scan failed' });
  }
}
