import { redirect } from "next/navigation";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { MatchesManager } from "@/components/admin/MatchesManager";
import { loadCurrentSeasonContext } from "@/lib/supabase/admin-season";
import { getCurrentAdmin } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminMatchesPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const ctx = await loadCurrentSeasonContext();
  if (!ctx) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)]">
        <AdminHeader adminLabel={admin.displayName || admin.email || "Admin"} />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-sm text-[var(--text-muted)]">
            Chưa có dữ liệu mùa giải.
          </p>
        </main>
      </div>
    );
  }

  const db = createAdminClient();
  const [matchesRes, resultsRes] = await Promise.all([
    db
      .from("matches")
      .select(
        "id, kind, status, sets_to_win, period_id, handicap_code, handicap_giver, match_sides(side, player_id)"
      )
      .eq("season_id", ctx.season.id)
      .order("created_at", { ascending: true }),
    db
      .from("results")
      .select("match_id, sets_a, sets_b, played_on, is_forfeit"),
  ]);

  const playerMap = new Map(ctx.players.map((p) => [p.id, p]));
  const periodMap = new Map(ctx.periods.map((p) => [p.id, p]));
  const resultMap = new Map(
    (resultsRes.data ?? []).map((r) => [r.match_id, r])
  );

  const matches = (matchesRes.data ?? []).map((r) => {
    const sides = (r.match_sides ?? []) as Array<{
      side: string;
      player_id: string;
    }>;
    const sideANames = sides
      .filter((s) => s.side === "a")
      .map((s) => playerMap.get(s.player_id)?.fullName ?? "?")
      .join(" + ");
    const sideBNames = sides
      .filter((s) => s.side === "b")
      .map((s) => playerMap.get(s.player_id)?.fullName ?? "?")
      .join(" + ");
    const period = periodMap.get(r.period_id);
    const res = resultMap.get(r.id);

    return {
      id: r.id,
      kind: r.kind as "singles" | "doubles",
      status: r.status,
      setsToWin: r.sets_to_win,
      periodId: r.period_id,
      periodNo: period?.periodNo ?? 1,
      periodStatus: period?.status ?? "draft",
      handicapCode: r.handicap_code,
      handicapGiver: r.handicap_giver as "a" | "b" | null,
      sideANames,
      sideBNames,
      setsA: res?.sets_a ?? null,
      setsB: res?.sets_b ?? null,
      playedOn: res?.played_on ?? null,
      isForfeit: res?.is_forfeit ?? false,
    };
  });

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)]">
      <AdminHeader adminLabel={admin.displayName || admin.email || "Admin"} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <h1 className="mb-4 text-xl font-extrabold">
          A5 · Quản lý trận & Sửa tỉ số
        </h1>
        <MatchesManager matches={matches} periods={ctx.periods} />
      </main>
    </div>
  );
}
