import { useState } from "react";
import type { FormEvent } from "react";
import type { AdminRole, Workspace } from "../../lib/cloud";
import { IconArrowRight, IconCheck, IconPlus } from "../Icons";

export function CloudSetupCard() {
  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">College workspace</p>
          <h1 className="page-title">Connect Supabase</h1>
        </div>
      </header>
      <section className="card">
        <h3>College spaces need a backend</h3>
        <p className="muted small">
          Your personal PullOut still works fully offline. Your college workspace needs a Supabase project, then this
          screen unlocks automatically.
        </p>
        <ol className="ws-steps">
          <li>Create a free project at supabase.com.</li>
          <li>
            Run the SQL in <code>supabase/migrations/</code> (or <code>supabase db push</code>).
          </li>
          <li>
            Deploy the two Edge Functions: <code>parse-timetable</code> and <code>notify-publish</code>.
          </li>
          <li>
            Enable Email under Authentication → Providers, and add this site URL to Redirect URLs.
          </li>
          <li>
            Copy <code>pullout-app/.env.example</code> to <code>.env</code> and fill in the project URL, anon key and
            VAPID public key. Restart the dev server. For GitHub Pages, add the same three names as repository Actions
            variables.
          </li>
        </ol>
        <p className="field-hint">
          Full setup commands are in <code>README.md → College workspaces</code>.
        </p>
      </section>
    </div>
  );
}

type SignInProps = {
  onLogin: () => Promise<void> | void;
  onEmailLogin: (email: string) => Promise<string | null>;
  onEmailVerify: (email: string, code: string) => Promise<string | null>;
  googleEnabled: boolean;
  busy: boolean;
  error: string;
};

export function SignInCard({ onLogin, onEmailLogin, onEmailVerify, googleEnabled, busy, error }: SignInProps) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailInfo, setEmailInfo] = useState("");

  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailBusy(true);
    setEmailError("");
    setEmailInfo("");
    const err = await onEmailLogin(clean);
    setEmailBusy(false);
    if (err) {
      setEmailError(err);
      return;
    }
    setSentTo(clean);
    setCode("");
    setEmailInfo(
      `We sent a sign-in code and link to ${clean}. Enter the code below, or open the link on this device.`,
    );
  };

  const verifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6) {
      setEmailError("Enter the code from your email.");
      return;
    }
    setVerifyBusy(true);
    setEmailError("");
    const err = await onEmailVerify(sentTo, code.trim());
    setVerifyBusy(false);
    if (err) setEmailError(err);
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">GGITS × PullOut</p>
          <h1 className="page-title">Your college workspace.</h1>
        </div>
      </header>
      <section className="card card-focus ws-hero">
        <span className="pill pill-emerald">Separate space</span>
        <h2 className="ws-title">One place for your whole department.</h2>
        <p className="muted">
          Sign in to join your department workspace with a code. Timetables pushed by your HOD arrive here — and as a
          phone notification. Your personal exams, timer and expenses stay private on this device.
        </p>
        <ul className="check-list ws-perks">
          <li>
            <IconCheck size={18} />
            <span>Exam timetables from the HOD — manual or uploaded from the official PDF</span>
          </li>
          <li>
            <IconCheck size={18} />
            <span>Skill roadmaps, project and certification tracking</span>
          </li>
          <li>
            <IconCheck size={18} />
            <span>Your student card: SGPA, skills, projects — visible only to your department admins</span>
          </li>
        </ul>

        <div className="ws-auth-block">
          <h3>Sign in with email</h3>
          <p className="muted small">
            No password needed. We’ll email you a sign-in link and code — use the email your HOD has on file (for
            example your college email).
          </p>
          <form onSubmit={sendLink}>
            <div className="field">
              <label htmlFor="signin-email">Email address</label>
              <input
                id="signin-email"
                className="input"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError("");
                }}
              />
            </div>
            {emailError && (
              <p className="form-error" role="alert">
                {emailError}
              </p>
            )}
            {emailInfo && (
              <p className="ws-info" role="status">
                {emailInfo}
              </p>
            )}
            <button className="btn btn-primary btn-block" type="submit" disabled={emailBusy || !email.trim()}>
              {emailBusy ? "Sending…" : sentTo ? "Send a new link" : "Email me a sign-in link"}{" "}
              <IconArrowRight size={18} />
            </button>
          </form>

          {sentTo && (
            <form onSubmit={verifyCode} className="ws-code-block">
              <div className="field">
                <label htmlFor="signin-code">Code from the email</label>
                <input
                  id="signin-code"
                  className="input ws-otp-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="12345678"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setEmailError("");
                  }}
                />
                <p className="field-hint">
                  Codes expire in 1 hour and work on any device. The email also has a sign-in link you can open on this
                  device.
                </p>
              </div>
              <button className="btn btn-ghost btn-block" type="submit" disabled={verifyBusy || code.trim().length < 6}>
                {verifyBusy ? "Verifying…" : "Verify code & sign in"}
              </button>
            </form>
          )}
        </div>

        {googleEnabled && (
          <>
            <div className="ws-or" aria-hidden="true">
              <span>or</span>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-ghost btn-lg btn-block" onClick={onLogin} disabled={busy}>
              {busy ? "Opening Google…" : "Continue with Google"} <IconArrowRight size={18} />
            </button>
            <p className="field-hint" style={{ marginTop: 10 }}>
              Use the Google account your HOD has on file.
            </p>
          </>
        )}
        {!googleEnabled && error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

type AdminSetupProps = {
  adminRoles: AdminRole[];
  institutes: Workspace[];
  onRefresh: () => void;
  busy: boolean;
  onCreateInstitute: (name: string) => Promise<void>;
  onCreateDepartment: (instituteId: string, name: string) => Promise<void>;
};

export function AdminSetup({ adminRoles, institutes, onRefresh, busy, onCreateInstitute, onCreateDepartment }: AdminSetupProps) {
  const isDean = adminRoles.includes("dean");
  const [instituteName, setInstituteName] = useState("Gyan Ganga Institute of Technology and Sciences");
  const [deptName, setDeptName] = useState("CSE");
  const [instituteId, setInstituteId] = useState(institutes[0]?.id ?? "");

  if (isDean) {
    return (
      <div className="screen">
        <header className="screen-head">
          <div>
            <p className="eyebrow">Dean · Institute workspace</p>
            <h1 className="page-title">Set up your institute.</h1>
          </div>
        </header>
        <section className="card card-focus">
          <h3>Create the institute workspace</h3>
          <p className="muted small">
            You are signed in as the whitelisted Dean. Create the institute once — HODs will create their department
            spaces under it.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onCreateInstitute(instituteName);
            }}
          >
            <div className="field">
              <label htmlFor="inst-name">Institute name</label>
              <input
                id="inst-name"
                className="input"
                value={instituteName}
                maxLength={80}
                onChange={(e) => setInstituteName(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy || instituteName.trim().length < 2}>
              <IconPlus size={18} /> {busy ? "Creating…" : "Create institute workspace"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  // Whitelisted HOD (may also be allowed to create a department under an existing institute).
  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">HOD · Department workspace</p>
          <h1 className="page-title">Create your department.</h1>
        </div>
      </header>
      <section className="card card-focus">
        <h3>Department workspace</h3>
        <p className="muted small">
          You are signed in as a whitelisted HOD. Pick the institute and create the department (for example CSE). A
          join code is generated for your students.
        </p>
        {institutes.length === 0 ? (
          <div className="ws-empty">
            <p className="muted">
              No institute workspace exists yet. Ask the Dean to sign in and create the institute first.
            </p>
            <button className="btn btn-ghost btn-sm" onClick={onRefresh}>
              Refresh
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = instituteId || institutes[0]?.id || "";
              if (chosen) onCreateDepartment(chosen, deptName);
            }}
          >
            <div className="field">
              <label htmlFor="dept-institute">Institute</label>
              <select
                id="dept-institute"
                className="input"
                value={instituteId || institutes[0]?.id || ""}
                onChange={(e) => setInstituteId(e.target.value)}
              >
                {institutes.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="dept-name">Department name</label>
              <input
                id="dept-name"
                className="input"
                value={deptName}
                maxLength={50}
                placeholder="e.g. CSE"
                onChange={(e) => setDeptName(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy || deptName.trim().length < 2}>
              <IconPlus size={18} /> {busy ? "Creating…" : "Create department & get join code"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

type JoinProps = {
  onSubmit: (code: string) => Promise<void>;
  busy: boolean;
  error: string;
};

export function JoinWorkspaceCard({ onSubmit, busy, error }: JoinProps) {
  const [code, setCode] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim()) onSubmit(code.trim().toUpperCase());
  };
  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Student · Join a workspace</p>
          <h1 className="page-title">Have a join code?</h1>
        </div>
      </header>
      <section className="card card-focus">
        <h3>Join your college workspace</h3>
        <p className="muted small">
          Enter the 6-character code your HOD shared (for example <code>K7M2QX</code>). Your request goes to the HOD for
          approval before the workspace opens.
        </p>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="join-code">Join code</label>
            <input
              id="join-code"
              className="input ws-join-code-input"
              value={code}
              maxLength={8}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="K7M2QX"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary btn-block" type="submit" disabled={busy || code.trim().length < 4}>
            {busy ? "Joining…" : "Request to join"} <IconArrowRight size={18} />
          </button>
        </form>
        <p className="field-hint" style={{ marginTop: 12 }}>
          No code yet? Ask your HOD / class representative. Only approved students can see the workspace.
        </p>
      </section>
    </div>
  );
}

type PendingProps = {
  workspaceName: string;
  status: "pending" | "rejected";
  onRefresh: () => void;
  refreshing: boolean;
};

export function PendingApprovalCard({ workspaceName, status, onRefresh, refreshing }: PendingProps) {
  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">{workspaceName}</p>
          <h1 className="page-title">{status === "pending" ? "Waiting for approval." : "Request not approved."}</h1>
        </div>
      </header>
      <section className="card">
        {status === "pending" ? (
          <>
            <span className="pill pill-emerald">Pending HOD approval</span>
            <p className="muted" style={{ marginTop: 12 }}>
              Your join request is with the HOD. Once approved, the timetable, roadmaps and your student card open here
              automatically.
            </p>
          </>
        ) : (
          <p className="muted">
            The HOD declined this request. Check the join code with your department and try again.
          </p>
        )}
        <button className="btn btn-ghost btn-block" style={{ marginTop: 14 }} onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Checking…" : "Refresh status"}
        </button>
      </section>
    </div>
  );
}
