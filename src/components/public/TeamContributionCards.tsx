import Link from "next/link";
import type { PlayerStats, TeamStanding } from "@/lib/domain/standings";

interface TeamRef {
  id: string;
  name: string;
  color: string | null;
  sortOrder: number;
}

export function TeamContributionCards({
  teams,
  teamStandings,
  playerStats,
}: {
  teams: TeamRef[];
  teamStandings: TeamStanding[];
  playerStats: PlayerStats[];
}) {
  const teamStandingMap = new Map(teamStandings.map((t) => [t.teamId, t]));

  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {teams.map((team) => {
        const members = playerStats
          .filter((p) => p.teamId === team.id)
          .sort(
            (a, b) =>
              b.totalWins - a.totalWins || b.ratingStart - a.ratingStart
          );
        const ts = teamStandingMap.get(team.id);
        const teamSinglesWins = ts?.singlesWins ?? 0;
        const teamDoublesWins = Math.max(
          0,
          (ts?.points ?? 0) - teamSinglesWins
        );
        const teamTotalPoints = ts?.points ?? 0;

        return (
          <div
            key={team.id}
            className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-xs"
          >
            <div
              className="flex items-center justify-between px-3.5 py-2.5 text-white"
              style={{ backgroundColor: team.color ?? "#2B6FD6" }}
            >
              <span className="text-sm font-extrabold">{team.name}</span>
              <span className="rounded-lg bg-black/25 px-2.5 py-1 text-sm font-black tracking-tight">
                {teamTotalPoints} điểm
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] text-[var(--text-muted)]">
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Thành viên</th>
                  <th className="px-1.5 py-1.5 text-center">XH</th>
                  <th className="px-1.5 py-1.5 text-center">Đơn</th>
                  <th className="px-1.5 py-1.5 text-center">Đôi</th>
                  <th className="px-2 py-1.5 text-center">Tổng</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m, i) => {
                  const personalTotal = m.singlesWins + m.doublesWins;
                  return (
                    <tr
                      key={m.playerId}
                      className="border-b border-[var(--border-subtle)]/50"
                    >
                      <td className="px-2 py-2 text-[var(--text-muted)]">
                        {i + 1}
                      </td>
                      <td className="px-2 py-2 font-bold">
                        <Link
                          href={`/players/${m.playerId}`}
                          className="hover:text-[var(--brand-purple)] hover:underline"
                        >
                          {m.fullName}
                        </Link>
                      </td>
                      <td className="px-1.5 py-2 text-center font-semibold text-[var(--brand-blue)] dark:text-[#60a5fa]">
                        {m.ratingStart}
                      </td>
                      <td className="px-1.5 py-2 text-center">{m.singlesWins}</td>
                      <td className="px-1.5 py-2 text-center">{m.doublesWins}</td>
                      <td className="px-2 py-2 text-center font-extrabold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                        {personalTotal}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-[var(--bg-page)] font-extrabold">
                  <td className="px-2 py-2" colSpan={3}>
                    Điểm đội
                  </td>
                  <td className="px-1.5 py-2 text-center">{teamSinglesWins}</td>
                  <td className="px-1.5 py-2 text-center">{teamDoublesWins}</td>
                  <td className="px-2 py-2 text-center text-sm text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                    {teamTotalPoints}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}
