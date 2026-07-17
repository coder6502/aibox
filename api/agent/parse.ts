import type { VercelRequest, VercelResponse } from '@vercel/node';
import { generateStructured } from '../../lib/gemini';

// pdf-parse reads real text out of the PDF buffer — this is what was missing before
import pdfParse from 'pdf-parse';

const RESUME_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    phone: { type: 'string' },
    location: { type: 'string' },
    linkedin_url: { type: 'string' },
    degree: { type: 'string' },
    branch: { type: 'string' },
    college: { type: 'string' },
    cgpa: { type: 'string' },
    skills: { type: 'array', items: { type: 'string' } },
    languages: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['name', 'skills', 'summary'],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { filename, mime, base64 } = req.body?.data ?? {};
  if (!base64) return res.status(400).json({ error: 'base64 file data required' });

  try {
    const buffer = Buffer.from(base64, 'base64');
    let resumeText = '';

    if (mime === 'application/pdf' || filename?.toLowerCase().endsWith('.pdf')) {
      const parsed = await pdfParse(buffer);
      resumeText = parsed.text;
    } else {
      // .txt or other plain-text-ish uploads
      resumeText = buffer.toString('utf-8');
    }

    resumeText = resumeText.trim();
    if (!resumeText) {
      return res.status(422).json({ error: 'Could not extract any text from this file. Try a text-based PDF (not a scanned image).' });
    }

    const prompt = `Extract structured data from this resume. If a field is not present, return an empty string or empty array — do not guess.

Resume text:
"""
${resumeText.slice(0, 8000)}
"""`;

    const parsedData = await generateStructured({ prompt, schema: RESUME_SCHEMA });

    res.json({ parsed: parsedData, extractedChars: resumeText.length });
  } catch (err) {
    console.error('Parser error:', err);
    res.status(500).json({ error: 'Failed to parse resume.' });
  }
}
