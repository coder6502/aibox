import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { chatWithAI, generateJobMatches, parseResume } from "@/lib/ai-chat.functions";
import "@/components/styles.css";

type Profile = {
  id: string; name: string | null; email: string | null; phone: string | null; location: string | null;
  linkedin_url: string | null; github_url: string | null; degree: string | null; branch: string | null;
  grad_year: string | null; college: string | null; cgpa: string | null; role_type: string | null;
  work_mode: string | null; summary: string | null; skills: string[]; locs: string[]; cos: string[];
  settings: Record<string, boolean>; current_title: string | null; current_company: string | null;
  years_experience: string | null; portfolio_url: string | null; expected_salary: string | null;
  notice_period: string | null; work_authorization: string | null; availability_date: string | null;
  languages: string[]; achievements: string | null; projects: string | null; certifications: string | null;
  resume_text: string | null;
};

type JobRow = {
  id: number; company: string; role: string; type: string; location: string; match_score: number;
  status: string; created_at: string; description?: string | null; reasoning?: string | null;
  apply_url?: string | null; salary?: string | null;
};

type ChatMsg = { role: "user" | "assistant"; content: string };
type LogEntry = { id: number; text: string; kind: "info" | "ok" | "warn" };

const EMPTY_PROFILE = (id: string, email: string | null): Profile => ({
  id, name: "", email, phone: "", location: "", linkedin_url: "", github_url: "", degree: "", branch: "",
  grad_year: "", college: "", cgpa: "", role_type: "", work_mode: "", summary: "", skills: [], locs: [],
  cos: [], settings: { autoapply: false, notify: true }, current_title: "", current_company: "",
  years_experience: "", portfolio_url: "", expected_salary: "", notice_period: "", work_authorization: "",
  availability_date: "", languages: [], achievements: "", projects: "", certifications: "", resume_text: "",
});

function ringColor(score: number) {
  if (score >= 90) return "#34d399";
  if (score >= 80) return "#a5b4fc";
  if (score >= 70) return "#fbbf24";
  return "#f87171";
}

export default function AIJobAgent() {
  const [session, setSession] = useState<import("@supabase/supabase-js").Session | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s);
      if (s) setAuthOpen(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <div className="aij-root">
      {session ? (
        <Dashboard session={session} showToast={showToast} />
      ) : (
        <Landing
          onLogin={() => { setAuthMode("login"); setAuthOpen(true); }}
          onSignup={() => { setAuthMode("signup"); setAuthOpen(true); }}
        />
      )}
      {authOpen && !session && (
        <AuthModal mode={authMode} onSwitchMode={setAuthMode} onClose={() => setAuthOpen(false)} onToast={showToast} />
      )}
      <div className={"toast" + (toast ? " show" : "")}>{toast}</div>
    </div>
  );
}

function Landing({ onLogin, onSignup }: { onLogin: () => void; onSignup: () => void }) {
  return (
    <div className="ln-view">
      <nav className="ln-nav">
        <div className="ln-logo">AI<span>JobAgent</span></div>
        <div className="ln-actions">
          <button className="ln-btn-login" onClick={onLogin}>Log in</button>
          <button className="ln-btn-signup" onClick={onSignup}>Sign up free</button>
        </div>
      </nav>
      <div className="ln-hero">
        <div className="ln-badge">
          <span style={{ width: 6, height: 6, borderRadius: 999, background: "#a5b4fc", display: "inline-block" }} />
          Now with real-time AI matching & auto-apply
        </div>
        <h1 className="ln-headline">Stop applying for weeks.<br /><span>Start interviewing in days.</span></h1>
        <button className="ln-btn-main" onClick={onSignup}>Start applying — it's free →</button>
      </div>
    </div>
  );
}

function AuthModal({ mode, onSwitchMode, onClose, onToast }: { mode: "login" | "signup"; onSwitchMode: (m: "login" | "signup") => void; onClose: () => void; onToast: (m: string) => void; }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) throw error;
        onToast("Account created. Welcome!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onToast("Signed in.");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="auth-frame">
        <button className="auth-close" onClick={onClose} aria-label="Close"><i className="ti ti-x" /></button>
        <div className="auth-header">
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>{mode === "signup" ? "Create your account" : "Welcome back"}</h2>
        </div>
        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="fl"><label>Full name</label><input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          )}
          <div className="fl"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="fl"><label>Password</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /></div>
          <button type="submit" className="bp" style={{ width: "100%", padding: "12px 0", marginTop: 6 }} disabled={busy}>
            {busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>
        <div style={{ textAlign: "center", marginTop: 18, fontSize: 13, color: "var(--color-text-secondary)" }}>
          {mode === "signup" ? (
            <button type="button" onClick={() => onSwitchMode("login")} style={{ background: "none", border: "none", color: "var(--brand-primary)", fontWeight: 600, cursor: "pointer" }}>Log in</button>
          ) : (
            <button type="button" onClick={() => onSwitchMode("signup")} style={{ background: "none", border: "none", color: "var(--brand-primary)", fontWeight: 600, cursor: "pointer" }}>Create an account</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Dashboard({ session, showToast }: { session: import("@supabase/supabase-js").Session; showToast: (m: string) => void; }) {
  const userId = session.user.id;
  const [tab, setTab] = useState<"dash" | "profile" | "jobs" | "chat" | "settings">("dash");
  const [pendingChat, setPendingChat] = useState(""); 
  const [profile, setProfile] = useState<Profile | null>(null);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [agentOn, setAgentOn] = useState(true);
  const [logs, setLogs] = useState<LogEntry[]>([{ id: 0, text: "Core systems securely connected.", kind: "ok" }]);
  const logIdRef = useRef(1);

  const addLog = useCallback((text: string, kind: LogEntry["kind"] = "info") => {
    setLogs((prev) => [{ id: logIdRef.current++, text, kind }, ...prev].slice(0, 30));
  }, []);

  useEffect(() => {
    (async () => {
      const { data: p } = await supabase.from("profiles").select("*").eq('id', userId).maybeSingle();
      if (p) {
        setProfile({
          ...(p as unknown as Profile),
          skills: Array.isArray((p as { skills?: unknown }).skills) ? ((p as { skills: string[] }).skills) : [],
          locs: Array.isArray((p as { locs?: unknown }).locs) ? ((p as { locs: string[] }).locs) : [],
          cos: Array.isArray((p as { cos?: unknown }).cos) ? ((p as { cos: string[] }).cos) : [],
          languages: Array.isArray((p as { languages?: unknown }).languages) ? ((p as { languages: string[] }).languages) : [],
          settings: ((p as { settings?: Record<string, boolean> }).settings) ?? { autoapply: false, notify: true },
        });
      } else {
        setProfile(EMPTY_PROFILE(userId, session.user.email ?? null));
      }
      const { data: j } = await supabase.from("user_jobs").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      setJobs((j as JobRow[] | null) ?? []);
    })();
  }, [userId, session.user.email]);

  const completion = useMemo(() => {
    if (!profile) return 0;
    const fields = [profile.name, profile.phone, profile.location, profile.linkedin_url, profile.degree, profile.college, profile.role_type, profile.summary];
    const arrs = [profile.skills.length > 0, profile.locs.length > 0, profile.cos.length > 0];
    const filled = fields.filter((v) => v && String(v).trim().length > 0).length + arrs.filter(Boolean).length;
    return Math.round((filled / (fields.length + arrs.length)) * 100);
  }, [profile]);

  const metrics = useMemo(() => {
    const applied = jobs.filter((j) => j.status === "Applied").length;
    const interviews = jobs.filter((j) => j.status === "Interview").length;
    return { matches: jobs.length, applied, interviews };
  }, [jobs]);

  const saveProfile = async (next: Profile) => {
    setProfile(next);
    const { error } = await supabase.from("profiles").upsert({ ...next, updated_at: new Date().toISOString() });
    if (error) showToast("Save failed: " + error.message);
    else showToast("Profile saved successfully");
  };

  const scanJobs = async () => {
    if (!profile) return;
    addLog("AI matching engine analyzing your profile…", "info");
    try {
      const existing = jobs.map((j) => `${j.company} — ${j.role}`);
      const { jobs: generated } = await generateJobMatches({ data: { profile, existing } });
      
      if (!generated || generated.length === 0) {
        addLog("No new matches this cycle.", "warn");
        return showToast("No new matches");
      }
      const { data, error } = await supabase.from("user_jobs").insert(generated.map((f: any) => ({ ...f, status: "Pending", user_id: userId }))).select();
      if (error) throw error;
      
      setJobs((prev) => [...((data as JobRow[]) ?? []), ...prev]);
      addLog(`Found ${generated.length} AI-matched roles.`, "ok");
      showToast(`+${generated.length} matches`);
    } catch (err) {
      addLog("Scan failed to connect to backend", "warn");
    }
  };

  const updateJobStatus = async (id: number, status: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status } : j)));
    await supabase.from("user_jobs").update({ status }).eq("id", id);
    addLog(`Marked #${id} as ${status}`, "ok");
  };

  const removeJob = async (id: number) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
    await supabase.from("user_jobs").delete().eq("id", id);
  };

  if (!profile) return <div className="app"><div className="empty">Loading your workspace…</div></div>;

  return (
    <div className="app">
      <div className="topbar">
        <div className="logo">AI<span>JobAgent</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="agent-status"><span className={"dot" + (agentOn ? "" : " off")} />{agentOn ? "Agent active" : "Agent idle"}</div>
          <button onClick={() => supabase.auth.signOut()} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)" }}><i className="ti ti-logout" style={{ fontSize: 20 }} /></button>
        </div>
      </div>

      <div className="mg">
        <div className="m"><div className="mv">{metrics.matches}</div><div className="ml">Matches</div></div>
        <div className="m"><div className="mv">{metrics.applied}</div><div className="ml">Applied</div></div>
        <div className="m"><div className="mv">{metrics.interviews}</div><div className="ml">Interviews</div></div>
        <div className="m"><div className="mv">{completion}%</div><div className="ml">Profile</div></div>
      </div>

      <div className="tabs">
        {(["dash", "profile", "jobs", "chat", "settings"] as const).map((t) => (
          <button key={t} className={"tab" + (tab === t ? " active" : "")} onClick={() => setTab(t)}>
            {t === "dash" ? "Dashboard" : t === "profile" ? "Profile" : t === "jobs" ? "Job matches" : t === "chat" ? "AI chat" : "Settings"}
          </button>
        ))}
      </div>

      <div className="panel">
        {tab === "dash" && (
          <DashTab jobs={jobs} logs={logs} onStatus={updateJobStatus} onQuickAction={(prompt) => { setPendingChat(prompt); setTab("chat"); }} />
        )}
        {tab === "profile" && <ProfileTab profile={profile} completion={completion} onSave={saveProfile} />}
        {tab === "jobs" && <JobsTab jobs={jobs} onScan={scanJobs} onStatus={updateJobStatus} onRemove={removeJob} agentOn={agentOn} setAgentOn={setAgentOn} logs={logs} />}
        {tab === "chat" && <ChatTab pendingChat={pendingChat} clearPending={() => setPendingChat("")} userId={userId} />}
        {tab === "settings" && <SettingsTab profile={profile} onSignOut={() => supabase.auth.signOut()} />}
      </div>
    </div>
  );
}

function DashTab({ jobs, logs, onQuickAction, onStatus }: { jobs: JobRow[]; logs: LogEntry[]; onQuickAction: (p: string) => void; onStatus: (id: number, s: string) => void; }) {
  const pendingJobs = jobs.filter((j) => j.status === "Pending").slice(0, 3);
  return (
    <>
      <div className="card">
        <div className="shd"><span className="sec">Agent activity today</span></div>
        {logs.slice(0, 3).map((l) => (
          <div className="log-item" key={l.id}><span className="log-dot" style={{ background: l.kind === "ok" ? "#10b981" : l.kind === "warn" ? "#fbbf24" : "#6366f1" }} /><span>{l.text}</span></div>
        ))}
      </div>
      <div className="card">
        <div className="sec">Top matches right now</div>
        {pendingJobs.length === 0 ? <div className="empty" style={{ padding: "1rem" }}>No outstanding matches. Run a scan in the matches tab.</div> : pendingJobs.map((j) => (
          <div className="job-card" key={j.id}>
            <div className="jc-top">
              <div><div className="jc-co">{j.company}</div><div className="jc-role">{j.role} · {j.location}</div></div>
              <div className="match-ring" style={{ color: ringColor(j.match_score), borderColor: ringColor(j.match_score) }}>{j.match_score}%</div>
            </div>
            <button className="bp" style={{ marginTop: 8 }} onClick={() => onStatus(j.id, "Applied")}>Apply Now</button>
          </div>
        ))}
      </div>
      <div className="card" style={{ background: "var(--color-background-secondary)", border: "none" }}>
        <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 8 }}>Quick actions</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          <span className="chip" onClick={() => onQuickAction("Find software engineering internships for CS students")}>Find jobs now ↗</span>
          <span className="chip" onClick={() => onQuickAction("Write a cold email to a tech recruiter")}>Cold email ↗</span>
          <span className="chip" onClick={() => onQuickAction("Analyze my rejection pattern")}>Fix rejections ↗</span>
        </div>
      </div>
    </>
  );
}

function TagField({ label, placeholder, items, onChange }: { label: string; placeholder: string; items: string[]; onChange: (v: string[]) => void; }) {
  const [val, setVal] = useState("");
  const add = () => {
    const t = val.trim();
    if (!t) return;
    if (items.includes(t)) { setVal(""); return; }
    onChange([...items, t]); setVal("");
  };
  return (
    <div className="fl">
      <label>{label}</label>
      <div className="tag-inp">
        <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={placeholder} />
        <button type="button" onClick={add} className="bd">Add</button>
      </div>
      <div className="tags-list">
        {items.map((t) => <span key={t} className="tag">{t}<button type="button" onClick={() => onChange(items.filter((x) => x !== t))}>×</button></span>)}
      </div>
    </div>
  );
}

function ProfileTab({ profile, completion, onSave }: { profile: Profile; completion: number; onSave: (p: Profile) => void; }) {
  const [draft, setDraft] = useState<Profile>(profile);
  useEffect(() => setDraft(profile), [profile]);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => ({ ...d, [k]: v }));
  
  const [uploadMsg, setUploadMsg] = useState("");
  const handleResumeFile = async (file: File) => {
    setUploadMsg("Extracting experience with AI…");
    try {
      const base64 = await new Promise<string>((res) => {
        const r = new FileReader();
        r.onload = () => res((r.result as string).split(",")[1]);
        r.readAsDataURL(file);
      });
      const { parsed } = await parseResume({ data: { filename: file.name, mime: file.type, base64 } });
      const merged = { ...draft, name: parsed.name || draft.name, location: parsed.location || draft.location, degree: parsed.degree || draft.degree, branch: parsed.branch || draft.branch, college: parsed.college || draft.college, cgpa: parsed.cgpa || draft.cgpa, summary: parsed.summary || draft.summary };
      setDraft(merged);
      onSave(merged);
      setUploadMsg("Resume imported successfully.");
    } catch (err) { setUploadMsg("Resume parsing failed."); }
  };

  return (
    <>
      <div className="profile-complete">
        <div className="pc-bar"><div className="pc-label">Profile completeness · {completion}%</div><div className="pbar"><div className="pfill" style={{ width: `${completion}%` }} /></div></div>
        <button className="bp" onClick={() => onSave(draft)}>Save</button>
      </div>
      <div className="card">
        <div className="sec">Resume upload</div>
        <label className="bp" style={{ display: "inline-block", cursor: "pointer" }}>Upload resume<input type="file" accept=".pdf,.doc,.txt" style={{ display: "none" }} onChange={(e) => { if (e.target.files?.[0]) handleResumeFile(e.target.files[0]); }} /></label>
        {uploadMsg && <div style={{ marginTop: 10, fontSize: 12, color: "var(--brand-primary)" }}>{uploadMsg}</div>}
      </div>
      <div className="card">
        <div className="sec">Personal & Education</div>
        <div className="row2"><div className="fl"><label>Full name</label><input value={draft.name ?? ""} onChange={(e) => set("name", e.target.value)} /></div><div className="fl"><label>Location</label><input value={draft.location ?? ""} onChange={(e) => set("location", e.target.value)} /></div></div>
        <div className="row2"><div className="fl"><label>Degree</label><input value={draft.degree ?? ""} onChange={(e) => set("degree", e.target.value)} /></div><div className="fl"><label>College</label><input value={draft.college ?? ""} onChange={(e) => set("college", e.target.value)} /></div></div>
        <TagField label="Skills" placeholder="Add a skill (Enter)" items={draft.skills} onChange={(v) => set("skills", v)} />
      </div>
      <button className="bp" style={{ width: "100%" }} onClick={() => onSave(draft)}>Sync Cloud Profile</button>
    </>
  );
}

function JobsTab({ jobs, onScan, onStatus, onRemove, agentOn, setAgentOn, logs }: { jobs: JobRow[]; onScan: () => void; onStatus: (id: number, s: string) => void; onRemove: (id: number) => void; agentOn: boolean; setAgentOn: (v: boolean) => void; logs: LogEntry[]; }) {
  return (
    <>
      <div className="card">
        <div className="shd">
          <div className="sec" style={{ margin: 0 }}>Agent control</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Auto-scan</span>
            <label className="switch">
              <input type="checkbox" checked={agentOn} onChange={(e) => setAgentOn(e.target.checked)} />
              <span className="slider" />
            </label>
          </div>
        </div>
        <button className="bp" onClick={onScan}>Scan for matches</button>
      </div>
      <div className="card">
        <div className="sec">Matches ({jobs.length})</div>
        {jobs.length === 0 ? <div className="empty">No matches yet. Run a scan.</div> : jobs.map((j: JobRow) => (
          <div className="job-card" key={j.id}>
            <div className="jc-top">
              <div><div className="jc-co">{j.company}</div><div className="jc-role">{j.role}</div></div>
              <div className="match-ring" style={{ color: ringColor(j.match_score), borderColor: ringColor(j.match_score) }}>{j.match_score}</div>
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              {j.status === "Pending" && <button className="bp" onClick={() => onStatus(j.id, "Applied")}>Apply</button>}
              {j.status === "Applied" && <button className="bp" onClick={() => onStatus(j.id, "Interview")}>Interview</button>}
              <button className="bd" onClick={() => onRemove(j.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ChatTab({ pendingChat, clearPending, userId }: { pendingChat: string; clearPending: () => void; userId: string }) {
  const [messages, setMessages] = useState<ChatMsg[]>([{ role: "assistant", content: "Hey! I'm your AI Job Agent. How can I help?" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pendingChat) {
      const autoSend = async () => {
        clearPending();
        const next = [...messages, { role: "user" as const, content: pendingChat }];
        setMessages(next);
        setBusy(true);
        try {
          const { reply } = await chatWithAI({ data: { messages: next, userId } });
          setMessages((m) => [...m, { role: "assistant", content: reply }]);
        } catch (err) { setMessages((m) => [...m, { role: "assistant", content: "⚠️ Engine connection error." }]); } finally { setBusy(false); }
      };
      autoSend();
    }
  }, [pendingChat, clearPending, messages]);

  const send = async () => {
    if (!input.trim() || busy) return;
    const next = [...messages, { role: "user" as const, content: input.trim() }];
    setMessages(next); setInput(""); setBusy(true);
    try {
      const { reply } = await chatWithAI({ data: { messages: next, userId } });
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch (err) { setMessages((m) => [...m, { role: "assistant", content: "⚠️ Connection error." }]); } finally { setBusy(false); }
  };

  return (
    <div className="card">
      <div className="sec">AI career coach</div>
      <div style={{ maxHeight: 420, overflowY: "auto", paddingBottom: "10px" }}>
        {messages.map((m, i) => <div key={i} className={m.role === "user" ? "u-box" : "ai-box"}>{m.content}</div>)}
        {busy && <div className="ai-box" style={{ opacity: 0.6 }}>Thinking…</div>}
      </div>
      <div className="ci"><input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask your agent…" /><button className="bp" onClick={send}>Send</button></div>
    </div>
  );
}

function SettingsTab({ profile, onSignOut }: { profile: Profile; onSignOut: () => void; }) {
  return (
    <div className="card">
      <div className="sec">Account Settings</div>
      <div style={{ marginBottom: 16, fontSize: "14px" }}>Logged in as: <strong>{profile.email}</strong></div>
      <button className="bd" onClick={onSignOut}>Sign out</button>
    </div>
  );
}