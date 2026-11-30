"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDateVN } from "@/lib/domain/progress";

interface MatchItem {
  id: string;
  kind: "singles" | "doubles";
  status: string;
  setsToWin: number;
  periodId: string;
  periodNo: number;
  periodStatus: string;
  handicapCode: string | null;
  handicapGiver: "a" | "b" | null;
  sideANames: string;
  sideBNames: string;
  setsA: number | null;
  setsB: number | null;
  playedOn: string | null;
  isForfeit: boolean;
}

interface PeriodOption {
  id: string;
  periodNo: number;
  status: string;
}

export function MatchesManager({
  matches,
  periods,
}: {
  matches: MatchItem[];
  periods: PeriodOption[];
}) {
  const router = useRouter();
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // State sửa/nhập tỉ số trực tiếp cho 1 trận đang mở
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSetsA, setEditSetsA] = useState<string>("3");
  const [editSetsB, setEditSetsB] = useState<string>("0");
  const [editPlayedOn, setEditPlayedOn] = useState<string>("");
  const [editReason, setEditReason] = useState<string>("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (periodFilter !== "all" && m.periodId !== periodFilter) return false;
      if (kindFilter !== "all" && m.kind !== kindFilter) return false;
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (
        q &&
        !m.sideANames.toLowerCase().includes(q) &&
        !m.sideBNames.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [matches, periodFilter, kindFilter, statusFilter, searchQuery]);

  const openScoreEditor = (m: MatchItem) => {
    setEditingId(m.id);
    setEditSetsA(m.setsA !== null ? String(m.setsA) : String(m.setsToWin));
    setEditSetsB(m.setsB !== null ? String(m.setsB) : "0");
    setEditPlayedOn(m.playedOn ?? new Date().toISOString().slice(0, 10));
    setEditReason("");
    setStatusMsg(null);
  };

  const handleSaveScore = async (m: MatchItem) => {
    setBusyId(m.id);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/matches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: m.id,
          action: "upsert_result",
          setsA: Number(editSetsA),
          setsB: Number(editSetsB),
          playedOn: editPlayedOn,
          reason: editReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi lưu tỉ số");
      setEditingId(null);
      setStatusMsg(
        `Đã lưu kết quả ${editSetsA}-${editSetsB} cho trận ${m.sideANames} vs ${m.sideBNames} (đã ghi nhật ký).`
      );
      router.refresh();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Lỗi lưu tỉ số.");
    } finally {
      setBusyId(null);
    }
  };

  const handleMovePeriod = async (match: MatchItem, targetPeriodId: string) => {
    if (targetPeriodId === match.periodId) return;

    let reason: string | undefined;
    if (match.periodStatus === "published") {
      const input = window.prompt(
        "Kỳ hiện tại đã đăng lịch. Nhập lý do chuyển trận (bắt buộc):"
      );
      if (!input?.trim()) {
        setStatusMsg("Đã hủy chuyển trận vì chưa nhập lý do.");
        return;
      }
      reason = input.trim();
    }

    setBusyId(match.id);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/matches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          action: "move_period",
          targetPeriodId,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi chuyển kỳ");
      setStatusMsg("Đã chuyển kỳ cho trận đấu và ghi nhật ký.");
      router.refresh();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Lỗi chuyển kỳ.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCancel = async (match: MatchItem) => {
    const nextStatus = match.status === "cancelled" ? "scheduled" : "cancelled";
    setBusyId(match.id);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/matches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          action: "set_status",
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi đổi trạng thái");
      setStatusMsg("Đã cập nhật trạng thái trận đấu.");
      router.refresh();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Lỗi đổi trạng thái.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {statusMsg && (
        <div className="rounded-xl border border-[var(--brand-purple)] bg-[var(--brand-purple)]/10 px-4 py-2.5 text-sm font-medium">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs font-semibold"
        >
          <option value="all">Tất cả kỳ ({matches.length})</option>
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              Kỳ {p.periodNo} ({p.status === "published" ? "Đã đăng" : "Nháp"})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs font-semibold"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="played">Đã thi đấu</option>
          <option value="scheduled">Chưa đấu</option>
          <option value="forfeit">Xử thua</option>
          <option value="cancelled">Đã hủy</option>
        </select>

        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs font-semibold"
        >
          <option value="all">Đơn & Đôi</option>
          <option value="singles">Chỉ đơn</option>
          <option value="doubles">Chỉ đôi</option>
        </select>

        <input
          type="text"
          placeholder="Tìm tên VĐV..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs sm:w-48"
        />

        <span className="col-span-2 text-xs text-[var(--text-muted)] sm:ml-auto">
          Hiển thị <strong>{filtered.length}</strong> trận
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        {filtered.map((m) => {
          const isEditing = editingId === m.id;
          const hasResult = m.setsA !== null && m.setsB !== null;

          return (
            <div
              key={m.id}
              className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded bg-[var(--brand-purple)]/15 px-1.5 py-0.5 font-bold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
                      {m.kind === "singles" ? "Đơn" : "Đôi"}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      Kỳ {m.periodNo} · Chấp:{" "}
                      <strong>{m.handicapCode ?? "0-0-0"}</strong>
                    </span>
                    {hasResult ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-extrabold text-emerald-600 dark:text-emerald-400">
                        Tỉ số: {m.setsA}-{m.setsB}
                        {m.isForfeit ? " (Xử thua)" : ""}
                        {m.playedOn ? ` · ${formatDateVN(m.playedOn)}` : ""}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">· {m.status}</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-bold">
                    {m.sideANames}{" "}
                    <span className="text-[var(--text-muted)]">vs</span>{" "}
                    {m.sideBNames}
                  </p>
                </div>

                <div className="flex flex-wrap shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      isEditing ? setEditingId(null) : openScoreEditor(m)
                    }
                    className={`h-8 rounded-lg px-3 text-xs font-bold text-white ${
                      hasResult
                        ? "bg-[var(--brand-orange)]"
                        : "bg-[var(--brand-blue)]"
                    }`}
                  >
                    {isEditing
                      ? "Đóng"
                      : hasResult
                        ? "Sửa tỉ số"
                        : "Nhập tỉ số"}
                  </button>

                  <select
                    aria-label="Chuyển kỳ"
                    disabled={
                      busyId === m.id ||
                      m.status === "played" ||
                      m.status === "forfeit"
                    }
                    value={m.periodId}
                    onChange={(e) => handleMovePeriod(m, e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        Kỳ {p.periodNo}
                      </option>
                    ))}
                  </select>

                  {(m.status === "scheduled" || m.status === "cancelled") && (
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => handleToggleCancel(m)}
                      className="h-8 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-semibold hover:border-red-500"
                    >
                      {m.status === "cancelled" ? "Mở lại" : "Hủy trận"}
                    </button>
                  )}
                </div>
              </div>

              {/* Khung nhập / sửa tỉ số trực tiếp cho Admin */}
              {isEditing && (
                <div className="flex flex-wrap items-end gap-2.5 rounded-xl border border-[var(--brand-purple)]/40 bg-[var(--bg-page)] p-3 text-xs">
                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Set {m.sideANames}</span>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={editSetsA}
                      onChange={(e) => setEditSetsA(e.target.value)}
                      className="h-9 w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-center text-sm font-extrabold"
                    />
                  </label>
                  <span className="pb-2 font-bold">-</span>
                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Set {m.sideBNames}</span>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={editSetsB}
                      onChange={(e) => setEditSetsB(e.target.value)}
                      className="h-9 w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-center text-sm font-extrabold"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Ngày đấu</span>
                    <input
                      type="date"
                      value={editPlayedOn}
                      onChange={(e) => setEditPlayedOn(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2"
                    />
                  </label>
                  <label className="flex min-w-[180px] flex-1 flex-col gap-1 font-semibold">
                    <span>
                      Lý do {hasResult ? "(bắt buộc khi sửa)" : "(tùy chọn)"}
                    </span>
                    <input
                      type="text"
                      placeholder="Ví dụ: Cầu thủ nhập nhầm tỉ số..."
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleSaveScore(m)}
                    className="h-9 rounded-lg bg-emerald-600 px-4 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyId === m.id ? "Đang lưu..." : "Lưu kết quả"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
