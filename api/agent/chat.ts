import type { VercelRequest, VercelResponse } from '@vercel/node';
import { generateText } from '../../lib/gemini';
import { supabaseAdmin } from '../../lib/supabase';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { messages, userId } = req.body?.data ?? {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array required' });
  }

  try {
    // Pull profile context so the agent actually knows the user (lightweight RAG)
    let profileContext = '';
    if (userId) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('name, role_type, skills, location, summary, current_title, years_experience')
        .eq('id', userId)
        .maybeSingle();

      const { data: recentJobs } = await supabaseAdmin
        .from('user_jobs')
        .select('company, role, status')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (profile) {
        profileContext = `
Candidate profile:
- Name: ${profile.name || 'Unknown'}
- Target role: ${profile.role_type || 'Unspecified'}
- Current title: ${profile.current_title || 'N/A'}, ${profile.years_experience || '0'} years experience
- Skills: ${(profile.skills || []).join(', ') || 'None listed'}
- Location: ${profile.location || 'Unspecified'}
- Summary: ${profile.summary || 'None'}
Recent job pipeline: ${(recentJobs || []).map((j) => `${j.role} @ ${j.company} (${j.status})`).join('; ') || 'None yet'}
`.trim();
      }
    }

    // Use FULL conversation history, not just the last message
    const history = messages
      .map((m: { role: string; content: string }) => `${m.role === 'user' ? 'Candidate' : 'Agent'}: ${m.content}`)
      .join('\n');

    const prompt = `You are an expert AI Career Agent helping a job seeker. Be specific and actionable, referencing their real profile data where relevant.

${profileContext ? profileContext + '\n\n' : ''}Conversation so far:
${history}

Respond as the Agent to the candidate's latest message.`;

    const reply = await generateText({ prompt });

    // Persist for real memory across sessions
    if (userId) {
      const lastUserMsg = messages[messages.length - 1];
      await supabaseAdmin.from('chat_messages').insert([
        { user_id: userId, role: 'user', content: lastUserMsg.content },
        { user_id: userId, role: 'assistant', content: reply },
      ]);
    }

    res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ reply: 'Core communication error.' });
  }
}
