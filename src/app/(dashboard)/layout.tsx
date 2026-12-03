import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/shared/sidebar";
import { WorkspaceShell } from "@/components/shared/workspace-shell";
import { AICommandBar } from "@/components/ai/ai-command-bar";
import { AuthSessionBoundary } from "@/components/shared/auth-session-boundary";
import { CallProvider } from '@/components/calls/call-provider';

import { EmailMailboxProvider } from "@/components/email/mailbox-state";
import { personalAIEnabled } from "@/lib/personal-ai/server";
import { callConfiguration } from "@/lib/calls/config";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [employmentResult, adminResult, profileResult, boardsResult, emailResult] =
    await Promise.all([
      supabase
        .from("employee_records")
        .select("completed_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.rpc("employee_admin_role"),
      supabase
        .from("profiles")
        .select("id, full_name, avatar_url, email")
        .eq("id", user.id)
        .single(),
      supabase
        .from("boards")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.rpc("email_enabled"),
    ]);

  const { data: employment, error: employmentError } = employmentResult;
  if (employmentError) throw new Error('Employee setup is temporarily unavailable.');
  if (!employment?.completed_at) redirect('/employee-setup');
  const { data: adminRole, error: adminError } = adminResult;
  if (adminError) throw new Error('Account permissions are temporarily unavailable.');
  const { data: profile, error: profileError } = profileResult;
  if (profileError) throw new Error("Profile is temporarily unavailable.");
  const { data: boards, error: boardsError } = boardsResult;
  if (boardsError) throw new Error("Boards are temporarily unavailable.");
  const { data: emailEnabled, error: emailError } = emailResult;
  if (emailError) throw new Error("Email availability is temporarily unavailable.");
  const callsEnabled = callConfiguration()?.enabled === true;

  return (
    <AuthSessionBoundary key={user.id} userId={user.id}>
      <CallProvider currentUserId={user.id} enabled={callsEnabled}>
        <EmailMailboxProvider userId={user.id} enabled={emailEnabled === true}>
          <WorkspaceShell
            userId={user.id}
            sidebar={
              <Sidebar
                isEmployeeAdmin={!!adminRole}
                emailEnabled={emailEnabled === true}
                toolsEnabled={personalAIEnabled()}
                boards={boards || []}
                userEmail={user.email || ""}
                userName={profile?.full_name || null}
                userAvatarUrl={profile?.avatar_url || null}
              />
            }
          >
            {children}
            <AICommandBar />
          </WorkspaceShell>
        </EmailMailboxProvider>
      </CallProvider>
    </AuthSessionBoundary>
  );
}
