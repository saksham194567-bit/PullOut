import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  cloudConfigured,
  cloudErrorMessage,
  getAuthProviders,
  requireCloud,
  type AdminRole,
  type Membership,
  type Workspace,
} from "../lib/cloud";
import {
  AdminSetup,
  CloudSetupCard,
  JoinWorkspaceCard,
  PendingApprovalCard,
  SignInCard,
} from "../components/college/CollegeAuth";
import { disablePush } from "../lib/push";
import { StudentWorkspace } from "../components/college/StudentWorkspace";
import { DepartmentAdmin } from "../components/college/DepartmentAdmin";
import { InstituteAdmin } from "../components/college/InstituteAdmin";

type Props = {
  addExam: (name: string, date: string, subjects: string[]) => void;
  toast: (msg: string) => void;
};

function normalizeMembership(row: any): Membership {
  const ws = Array.isArray(row.workspace) ? row.workspace[0] : row.workspace;
  return { ...row, workspace: ws ?? null } as Membership;
}

export function CollegeScreen({ addExam, toast }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(cloudConfigured);
  const [dataLoading, setDataLoading] = useState(false);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [authError, setAuthError] = useState("");
  const [pageError, setPageError] = useState("");
  const [joinError, setJoinError] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    if (!cloudConfigured) return;
    let active = true;
    getAuthProviders().then((p) => {
      if (active) setGoogleEnabled(p.google);
    });
    return () => {
      active = false;
    };
  }, []);

  // --- Auth session ---
  useEffect(() => {
    if (!cloudConfigured) {
      setAuthLoading(false);
      return;
    }
    const sb = requireCloud();
    sb.auth
      .getSession()
      .then(({ data }) => {
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      })
      .catch(() => setAuthLoading(false));
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(
    async (uidArg?: string) => {
      if (!cloudConfigured) return;
      const uid = uidArg ?? user?.id;
      if (!uid) return;
      const sb = requireCloud();
      setDataLoading(true);
      setPageError("");
      try {
        // Make sure the profile row exists even for accounts created before the schema was installed.
        if (user) {
          const meta = user.user_metadata ?? {};
          await sb.from("profiles").upsert(
            {
              id: user.id,
              email: (user.email ?? "").toLowerCase(),
              full_name: String(meta.full_name ?? meta.name ?? ""),
            },
            { onConflict: "id", ignoreDuplicates: true },
          );
        }

        const [memRes, roleRes, wsRes] = await Promise.all([
          sb
            .from("workspace_members")
            .select("*, workspace:workspaces(*)")
            .eq("user_id", uid)
            .order("requested_at", { ascending: false }),
          sb.rpc("my_admin_roles"),
          sb.from("workspaces").select("*").order("name", { ascending: true }),
        ]);
        if (memRes.error) throw memRes.error;
        if (roleRes.error) throw roleRes.error;
        if (wsRes.error) throw wsRes.error;
        setMemberships((memRes.data ?? []).map(normalizeMembership));
        setAdminRoles(((roleRes.data ?? []) as { role: AdminRole }[]).map((r) => r.role));
        setWorkspaces((wsRes.data ?? []) as Workspace[]);
      } catch (err) {
        setPageError(cloudErrorMessage(err));
      } finally {
        setDataLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (cloudConfigured && user) {
      refresh(user.id);
    } else {
      setMemberships([]);
      setAdminRoles([]);
      setWorkspaces([]);
    }
  }, [user, refresh]);

  const handleLogin = async () => {
    setAuthError("");
    setBusy(true);
    try {
      const sb = requireCloud();
      const base = `${window.location.origin}${window.location.pathname}`;
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${base}#/college`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(cloudErrorMessage(err));
      setBusy(false);
    }
  };

  const handleEmailLogin = async (email: string): Promise<string | null> => {
    try {
      const sb = requireCloud();
      const base = `${window.location.origin}${window.location.pathname}`;
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${base}#/college`,
          shouldCreateUser: true,
        },
      });
      if (error) return cloudErrorMessage(error);
      return null;
    } catch (err) {
      return cloudErrorMessage(err);
    }
  };

  const handleEmailVerify = async (email: string, code: string): Promise<string | null> => {
    try {
      const sb = requireCloud();
      const { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
      if (error) return cloudErrorMessage(error);
      return null;
    } catch (err) {
      return cloudErrorMessage(err);
    }
  };

  const handleLogout = async () => {
    if (!cloudConfigured) return;
    try {
      await disablePush();
    } catch {
      /* best-effort: the server row is scoped to this user anyway */
    }
    await requireCloud().auth.signOut();
    setMemberships([]);
    setAdminRoles([]);
    setWorkspaces([]);
    setPageError("");
    setJoinError("");
  };

  const createInstitute = async (name: string) => {
    setBusy(true);
    setPageError("");
    try {
      const { error } = await requireCloud().rpc("create_institute", { p_name: name });
      if (error) throw error;
      toast("Institute workspace created");
      await refresh();
    } catch (err) {
      setPageError(cloudErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const createDepartment = async (instituteId: string, name: string) => {
    setBusy(true);
    setPageError("");
    try {
      const { error } = await requireCloud().rpc("create_department", {
        p_institute: instituteId,
        p_name: name,
      });
      if (error) throw error;
      toast("Department workspace created — share the join code");
      await refresh();
    } catch (err) {
      setPageError(cloudErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const joinWithCode = async (code: string) => {
    setBusy(true);
    setJoinError("");
    try {
      const { error } = await requireCloud().rpc("join_with_code", { p_code: code });
      if (error) throw error;
      toast("Join request sent");
      await refresh();
    } catch (err) {
      setJoinError(cloudErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const manualRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const institutes = useMemo(() => workspaces.filter((w) => w.kind === "institute"), [workspaces]);
  const departments = useMemo(() => workspaces.filter((w) => w.kind === "department"), [workspaces]);

  const approvedAdminMems = memberships.filter(
    (m) => m.status === "approved" && (m.role === "institute_admin" || m.role === "department_admin"),
  );
  const instituteMem = approvedAdminMems.find((m) => m.role === "institute_admin");
  const deptAdminMem = approvedAdminMems.find((m) => m.role === "department_admin");
  const studentMem = [...memberships]
    .filter((m) => m.role === "student")
    .sort((a, b) => (a.status === "approved" ? -1 : 1) - (b.status === "approved" ? -1 : 1))[0];

  // -------------------------------------------------------------------------
  if (!cloudConfigured) return <CloudSetupCard />;
  if (authLoading) {
    return (
      <div className="screen">
        <section className="card ws-hero">
          <p className="muted">Checking your session…</p>
        </section>
      </div>
    );
  }
  if (!user)
    return (
      <SignInCard
        onLogin={handleLogin}
        onEmailLogin={handleEmailLogin}
        onEmailVerify={handleEmailVerify}
        googleEnabled={googleEnabled}
        busy={busy}
        error={authError}
      />
    );

  const roleLabel = instituteMem
    ? "Dean · institute admin"
    : deptAdminMem
      ? "HOD · department admin"
      : studentMem
        ? `${studentMem.workspace?.name ?? "College"} · student`
        : adminRoles.includes("dean")
          ? "Dean (setup pending)"
          : adminRoles.includes("hod")
            ? "HOD (setup pending)"
            : "Student";

  let body: ReactNode;
  if (dataLoading && memberships.length === 0 && workspaces.length === 0 && adminRoles.length === 0) {
    body = (
      <div className="screen">
        <section className="card ws-hero">
          <p className="muted">Loading your college workspace…</p>
        </section>
      </div>
    );
  } else if (instituteMem && (adminRoles.includes("dean") || !deptAdminMem)) {
    body = (
      <InstituteAdmin
        key={instituteMem.workspace_id}
        user={user}
        membership={instituteMem}
        workspace={instituteMem.workspace}
        departments={departments.filter((d) => d.parent_id === instituteMem.workspace_id)}
        onRefresh={() => refresh()}
        toast={toast}
      />
    );
  } else if (deptAdminMem) {
    body = (
      <DepartmentAdmin
        key={deptAdminMem.workspace_id}
        user={user}
        membership={deptAdminMem}
        workspace={deptAdminMem.workspace}
        toast={toast}
      />
    );
  } else if (adminRoles.length > 0) {
    body = (
      <AdminSetup
        adminRoles={adminRoles}
        institutes={institutes}
        onRefresh={manualRefresh}
        busy={busy}
        onCreateInstitute={createInstitute}
        onCreateDepartment={createDepartment}
      />
    );
  } else if (studentMem?.status === "approved" && studentMem.workspace) {
    body = (
      <StudentWorkspace
        key={studentMem.workspace_id}
        user={user}
        membership={studentMem}
        workspace={studentMem.workspace}
        addExam={addExam}
        toast={toast}
      />
    );
  } else if (studentMem && (studentMem.status === "pending" || studentMem.status === "rejected")) {
    body = (
      <PendingApprovalCard
        workspaceName={studentMem.workspace?.name ?? "Department workspace"}
        status={studentMem.status}
        onRefresh={manualRefresh}
        refreshing={refreshing}
      />
    );
  } else {
    body = <JoinWorkspaceCard onSubmit={joinWithCode} busy={busy} error={joinError} />;
  }

  return (
    <>
      <div className="ws-account">
        <div className="ws-account-id">
          <span className="ws-account-email" title={user.email ?? ""}>
            {user.email}
          </span>
          <span className="pill">{roleLabel}</span>
        </div>
        <button className="btn btn-quiet btn-sm" onClick={handleLogout}>
          Sign out
        </button>
      </div>
      {pageError && (
        <div className="card ws-error" role="alert">
          <span>{pageError}</span>
          <button className="btn btn-ghost btn-sm" onClick={manualRefresh}>
            Retry
          </button>
        </div>
      )}
      {body}
    </>
  );
}
