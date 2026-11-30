import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminHeader } from "@/components/admin/AdminHeader";
import {
  computePlayerStats,
  computeTeamStandings,
  type MatchResultRecord,
} from "@/lib/domain/standings";
import { detectConflictMatchIds } from "@/lib/domain/submissions";
import { loadCurrentSeasonContext } from "@/lib/supabase/admin-season";
import { getCurrentAdmin } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const ctx = await loadCurrentSeasonContext();

  let totalMatches = 0;
  let playedCount = 0;
  let pendingCount = 0;
  let conflictCount = 0;
  let teamStandings: ReturnType<typeof computeTeamStandings> = [];
  let topPlayers: ReturnType<typeof computePlayerStats> = [];

  if (ctx) {
    const db = createAdminClient();
    const [matchesRes, resultsRes, pendingRes] = await Promise.all([
      db
        .from("matches")
        .select("id, kind, status, match_sides(side, player_id)")
        .eq("season_id", ctx.season.id),
      db
        .from("results")
        .select("match_id, sets_a, sets_b, winner_side, is_forfeit, forfeit_kind"),
      db
        .from("score_submissions")
        .select("id, match_id, sets_a, sets_b, status")
        .eq("status", "pending"),
    ]);

    const matchRows = matchesRes.data ?? [];
    totalMatches = matchRows.length;
    playedCount = matchRows.filter(
      (m) => m.status === "played" || m.status === "forfeit"
    ).length;

    const pendingRows = pendingRes.data ?? [];
    pendingCount = pendingRows.length;
    conflictCount = detectConflictMatchIds(
      pendingRows.map((p) => ({
        id: p.id,
        matchId: p.match_id,
        setsA: p.sets_a,
        setsB: p.sets_b,
        status: p.status,
      }))
    ).size;

    const playerTeamMap = new Map(ctx.players.map((p) => [p.id, p.teamId]));
    const standingMatches = matchRows.map((m) => {
      const sides = (m.match_sides ?? []) as Array<{
        side: string;
        player_id: string;
      }>;
      const sideAPlayerIds = sides
        .filter((s) => s.side === "a")
        .map((s) => s.player_id);
      const sideBPlayerIds = sides
        .filter((s) => s.side === "b")
        .map((s) => s.player_id);
      return {
        id: m.id,
        kind: m.kind as "singles" | "doubles",
        sideAPlayerIds,
        sideBPlayerIds,
        teamAId: playerTeamMap.get(sideAPlayerIds[0] ?? "") ?? "",
        teamBId: playerTeamMap.get(sideBPlayerIds[0] ?? "") ?? "",
      };
    });

    const results: MatchResultRecord[] = (resultsRes.data ?? []).map((r) => ({
      matchId: r.match_id,
      setsA: r.sets_a,
      setsB: r.sets_b,
      winnerSide: (r.winner_side as "a" | "b" | null) ?? null,
      isForfeit: Boolean(r.is_forfeit),
      forfeitKind:
        (r.forfeit_kind as "winner_a" | "winner_b" | "both" | null) ?? null,
    }));

    teamStandings = computeTeamStandings(
      ctx.teams,
      standingMatches,
      results,
      ctx.season.settings
    );

    topPlayers = computePlayerStats(
      ctx.players,
      standingMatches,
      results,
      ctx.season.settings
    )
      .sort(
        (a, b) =>
          b.totalWins - a.totalWins ||
          b.winPct - a.winPct ||
          a.totalLosses - b.totalLosses
      )
      .slice(0, 10);
  }

  const publishedPeriods =
    ctx?.periods.filter((p) => p.status === "published").length ?? 0;
  const progressPct =
    totalMatches > 0 ? Math.round((playedCount / totalMatches) * 100) : 0;
  const teamMap = new Map((ctx?.teams ?? []).map((t) => [t.id, t]));

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)]">
      <AdminHeader
        adminLabel={admin.displayName || admin.email || "Admin"}
        pendingCount={pendingCount}
      />

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Khối 1: Tổng quan mùa giải & Chỉ số nhanh */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold">Tổng quan mùa giải</h1>
              {ctx && (
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {ctx.season.name} ({ctx.season.code}) · Trạng thái:{" "}
                  <strong className="text-[var(--text-main)]">
                    {ctx.season.status}
                  </strong>
                </p>
              )}
            </div>
            <Link
              href="/"
              className="text-xs font-semibold text-[var(--brand-blue)] hover:underline"
            >
              Xem trang công khai →
            </Link>
          </div>

          {ctx ? (
            <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                <p className="text-xl font-extrabold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                  {playedCount}/{totalMatches}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Trận đã đấu ({progressPct}%)
                </p>
              </div>

              <Link
                href="/admin/submissions"
                className={`rounded-xl p-3.5 transition ${
                  pendingCount > 0
                    ? "border border-[var(--brand-orange)] bg-[var(--brand-orange)]/10"
                    : "bg-[var(--bg-page)]"
                }`}
              >
                <p className="text-xl font-extrabold text-[var(--brand-orange)]">
                  {pendingCount}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Tỉ số chờ duyệt
                  {conflictCount > 0 ? ` (${conflictCount} xung đột)` : ""}
                </p>
              </Link>

              <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                <p className="text-xl font-extrabold text-[var(--brand-blue)] dark:text-[#60a5fa]">
                  {ctx.teams.length} / {ctx.players.length}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Đội / Tuyển thủ
                </p>
              </div>

              <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                <p className="text-xl font-extrabold text-emerald-500">
                  {publishedPeriods}/{ctx.periods.length}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Kỳ đã công bố
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-[var(--brand-orange)]">
              Chưa có dữ liệu mùa giải. Hãy chạy <code>npm run seed</code>.
            </p>
          )}
        </section>

        {/* Khối 2: Xếp hạng 4 đội & Top cầu thủ xuất sắc theo tiến độ */}
        {ctx && (
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  Bảng xếp hạng &amp; Điểm các đội
                </h2>
                <Link
                  href="/standings"
                  className="text-xs font-semibold text-[var(--brand-blue)] hover:underline"
                >
                  Chi tiết →
                </Link>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-3">Đội</th>
                      <th className="px-2 py-2 text-center">Trận</th>
                      <th className="px-2 py-2 text-center">T-B</th>
                      <th className="px-2 py-2 text-center">HS Set</th>
                      <th className="py-2 pl-2 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamStandings.map((t, idx) => (
                      <tr
                        key={t.teamId}
                        className="border-b border-[var(--border-subtle)]/50 last:border-0"
                      >
                        <td className="py-2.5 pr-2 font-bold text-[var(--text-muted)]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 font-bold">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: t.color ?? "#2B6FD6" }}
                            />
                            {t.teamName}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-center">{t.played}</td>
                        <td className="px-2 py-2.5 text-center">
                          {t.wins}-{t.losses}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          {t.setDiff > 0 ? `+${t.setDiff}` : t.setDiff}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-extrabold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                          {t.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  Top 10 cầu thủ xuất sắc theo tiến độ
                </h2>
                <Link
                  href="/admin/progress"
                  className="text-xs font-semibold text-[var(--brand-blue)] hover:underline"
                >
                  Tiến độ kỳ →
                </Link>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-3">Tuyển thủ</th>
                      <th className="px-2 py-2 text-center">Điểm</th>
                      <th className="px-2 py-2 text-center">Đã đấu</th>
                      <th className="px-2 py-2 text-center">T-B</th>
                      <th className="py-2 pl-2 text-right">Tỷ lệ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topPlayers.map((p, idx) => {
                      const tm = teamMap.get(p.teamId);
                      return (
                        <tr
                          key={p.playerId}
                          className="border-b border-[var(--border-subtle)]/50 last:border-0"
                        >
                          <td className="py-2.5 pr-2 font-bold text-[var(--text-muted)]">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-bold">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: tm?.color ?? "#2B6FD6",
                                }}
                              />
                              <span>{p.fullName}</span>
                              <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                ({tm?.name})
                              </span>
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-center font-bold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                            {p.totalWins}
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            {p.totalMatches}
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            {p.totalWins}-{p.totalLosses}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-extrabold text-emerald-500">
                            {p.winPct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Khối 3: Phân nhóm 3 cụm chức năng theo tần suất sử dụng */}
        <section className="flex flex-col gap-5">
          <div>
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              1. Vận hành hằng ngày
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/admin/submissions"
                className={`rounded-2xl border bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)] ${
                  pendingCount > 0
                    ? "border-[var(--brand-orange)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-extrabold">Hàng đợi duyệt tỉ số</p>
                  {pendingCount > 0 && (
                    <span className="rounded-full bg-[var(--brand-orange)] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      {pendingCount}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Duyệt, sửa hoặc từ chối tỉ số do thành viên gửi lên.
                </p>
              </Link>

              <Link
                href="/admin/matches"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Quản lý &amp; Sửa tỉ số trận</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Xem trận đã đấu, nhập trực tiếp hoặc sửa tỉ số bị nhầm.
                </p>
              </Link>

              <Link
                href="/admin/progress"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Tiến độ &amp; Cảnh báo</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Theo dõi tỷ lệ hoàn thành kỳ và danh sách VĐV còn nợ trận.
                </p>
              </Link>

              <Link
                href="/admin/fund"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Quản lý Quỹ CLB (50k)</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Bấm +50k nhanh, ghi khoản chi và theo dõi số dư quỹ.
                </p>
              </Link>
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              2. Theo từng kỳ &amp; Cuối mùa
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/admin/schedule"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Sinh lịch &amp; Đăng kỳ</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Sinh 132 trận, chỉnh ngày từng kỳ và công bố lịch cho CLB.
                </p>
              </Link>

              <Link
                href="/admin/forfeits"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Đóng kỳ &amp; Xử thua</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Xử thua trận tồn khi hết kỳ và khóa kỳ thi đấu.
                </p>
              </Link>

              <Link
                href="/admin/ratings"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Điều chỉnh điểm cuối mùa</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Xem gợi ý tăng/giảm điểm theo luật và chốt điểm Mùa sau.
                </p>
              </Link>

              <Link
                href="/admin/data"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Xuất Excel (.xlsx)</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Tải file Excel 4 sheet để sao lưu dữ liệu cuối mỗi kỳ.
                </p>
              </Link>
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              3. Thiết lập &amp; Hệ thống
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/admin/teams"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Đội &amp; Tuyển thủ</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Đổi tên đội, màu đội, sửa điểm trình và đánh dấu điểm tạm.
                </p>
              </Link>

              <Link
                href="/admin/handicap"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Bảng chấp</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Chỉnh mã chấp từng mức chênh và tự tính lại trận chưa đấu.
                </p>
              </Link>

              <Link
                href="/admin/settings"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Cấu hình mùa giải</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Ngưỡng tăng/giảm điểm, cảnh báo trận tồn, số bàn và chống spam.
                </p>
              </Link>

              <Link
                href="/admin/audit"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--brand-purple)]"
              >
                <p className="text-sm font-extrabold">Nhật ký thao tác</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Truy vết toàn bộ lịch sử sửa tỉ số, sửa điểm và đăng lịch.
                </p>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
