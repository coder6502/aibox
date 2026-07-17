// These now call same-origin Vercel serverless functions (no separate backend server/URL needed)

export async function chatWithAI(payload: { data: { messages: any[]; userId?: string } }) {
  const response = await fetch(`/api/agent/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('AI Chat Engine Offline');
  return response.json();
}

export async function generateJobMatches(payload: { data: { profile: any; existing: string[] } }) {
  const response = await fetch(`/api/agent/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Scraper Engine Offline');
  return response.json();
}

export async function parseResume(payload: { data: { filename: string; mime: string; base64: string } }) {
  const response = await fetch(`/api/agent/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Resume Parser Offline');
  return response.json();
}
