import { createClient } from "@/lib/supabase/server";
import { BoardList } from "@/components/board/board-list";
import { BoardInvitationInbox } from "@/components/board/board-invitation-inbox";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { redirect } from "next/navigation";
import type {
  DashboardActivityItem,
  DashboardSnapshot,
} from "@/lib/dashboard/types";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profileResult, boardsResult, snapshotResult, activityResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single(),
      supabase
        .from("boards")
        .select("*")
        .order("updated_at", { ascending: false }),
      supabase.rpc("dashboard_snapshot"),
      supabase
        .from("activity_log")
        .select(
          `id, action, changes, created_at, card_id, actor_id,
           actor:profiles!activity_log_actor_id_fkey(id, full_name, avatar_url, email, created_at, updated_at),
           card:cards!activity_log_card_id_fkey(id, title, board_id)`
        )
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (profileResult.error) throw new Error("Profile is temporarily unavailable.");
  if (boardsResult.error) throw new Error("Boards are temporarily unavailable.");
  if (snapshotResult.error || !snapshotResult.data)
    throw new Error("Dashboard statistics are temporarily unavailable.");
  if (activityResult.error) throw new Error("Recent activity is temporarily unavailable.");

  const profile = profileResult.data;
  const boards = boardsResult.data;
  const snapshot = snapshotResult.data as unknown as DashboardSnapshot;
  const activity = activityResult.data as unknown as DashboardActivityItem[];

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-7 md:py-7">
      <header className="workspace-page-intro mb-5">
        <h1>
          All Boards
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {profile?.full_name ? `${profile.full_name.split(" ")[0]}, here’s what’s happening across your projects.` : "See what’s happening across your projects."}
        </p>
      </header>

      <div className="mb-6">
        <DashboardStats stats={snapshot.stats} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(260px,300px)]">
        <div className="min-w-0">
          <BoardInvitationInbox userId={user.id} />
          <h2 className="mb-4 text-lg font-semibold tracking-tight text-foreground">
            Your boards
          </h2>
          <BoardList
            boards={boards || []}
            userId={user.id}
            boardStats={snapshot.boards}
          />
        </div>
        <div className="min-w-0">
          <RecentActivity items={activity} />
        </div>
      </div>

      <OnboardingWizard
        userName={profile?.full_name || null}
        boardCount={boards?.length || 0}
        userId={user.id}
      />
    </div>
  );
}
