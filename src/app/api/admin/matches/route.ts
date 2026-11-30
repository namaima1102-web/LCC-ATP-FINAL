import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { validateScore } from "@/lib/domain/handicap";
import { getTodayVN } from "@/lib/domain/progress";
import { getCurrentAdmin } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Không có quyền Admin." }, { status: 401 });
  }

  const body = (await request.json()) as {
    matchId: string;
    action: "move_period" | "set_status" | "upsert_result";
    targetPeriodId?: string;
    status?: "scheduled" | "cancelled";
    setsA?: number;
    setsB?: number;
    playedOn?: string;
    reason?: string;
  };

  if (!body.matchId) {
    return NextResponse.json({ error: "Thiếu matchId." }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: matchRow, error: mErr } = await db
    .from("matches")
    .select("id, period_id, status, sets_to_win, periods(status, period_no)")
    .eq("id", body.matchId)
    .maybeSingle();

  if (mErr || !matchRow) {
    return NextResponse.json({ error: "Không tìm thấy trận đấu." }, { status: 404 });
  }

  if (body.action === "upsert_result") {
    const setsA = Number(body.setsA);
    const setsB = Number(body.setsB);
    const check = validateScore(setsA, setsB, matchRow.sets_to_win);
    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const { data: prevResult } = await db
      .from("results")
      .select("sets_a, sets_b, played_on, winner_side, is_forfeit")
      .eq("match_id", matchRow.id)
      .maybeSingle();

    if (prevResult && !body.reason?.trim()) {
      return NextResponse.json(
        { error: "Khi sửa kết quả đã duyệt, vui lòng nhập lý do để lưu nhật ký." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const playedOn = body.playedOn || prevResult?.played_on || getTodayVN();

    const { error: resErr } = await db.from("results").upsert(
      {
        match_id: matchRow.id,
        sets_a: setsA,
        sets_b: setsB,
        played_on: playedOn,
        winner_side: check.winnerSide,
        is_forfeit: false,
        forfeit_kind: null,
        approved_by: admin.userId,
        approved_at: now,
      },
      { onConflict: "match_id" }
    );

    if (resErr) {
      return NextResponse.json({ error: resErr.message }, { status: 500 });
    }

    await db
      .from("matches")
      .update({ status: "played" })
      .eq("id", matchRow.id);

    await db
      .from("score_submissions")
      .update({ status: "superseded", reviewed_by: admin.userId, reviewed_at: now })
      .eq("match_id", matchRow.id)
      .eq("status", "pending");

    await writeAuditLog({
      actor: admin.userId,
      action: prevResult ? "edit_approved_result" : "admin_enter_result",
      entity: "results",
      entityId: matchRow.id,
      before: prevResult ?? null,
      after: { sets_a: setsA, sets_b: setsB, played_on: playedOn, winner_side: check.winnerSide },
      reason: body.reason?.trim() || null,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "move_period") {
    if (!body.targetPeriodId) {
      return NextResponse.json({ error: "Thiếu kỳ đích." }, { status: 400 });
    }

    const currentPeriod = matchRow.periods as unknown as {
      status: string;
      period_no: number;
    } | null;

    if (currentPeriod?.status === "published" && !body.reason?.trim()) {
      return NextResponse.json(
        { error: "Kỳ hiện tại đã đăng lịch, bắt buộc phải nhập lý do khi chuyển trận." },
        { status: 400 }
      );
    }

    const { error: upErr } = await db
      .from("matches")
      .update({ period_id: body.targetPeriodId })
      .eq("id", matchRow.id);

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }

    await writeAuditLog({
      actor: admin.userId,
      action: "move_match_period",
      entity: "matches",
      entityId: matchRow.id,
      before: { period_id: matchRow.period_id },
      after: { period_id: body.targetPeriodId },
      reason: body.reason?.trim() || null,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "set_status") {
    if (body.status !== "scheduled" && body.status !== "cancelled") {
      return NextResponse.json({ error: "Trạng thái không hợp lệ." }, { status: 400 });
    }

    const { error: upErr } = await db
      .from("matches")
      .update({ status: body.status })
      .eq("id", matchRow.id);

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }

    await writeAuditLog({
      actor: admin.userId,
      action: "update_match_status",
      entity: "matches",
      entityId: matchRow.id,
      before: { status: matchRow.status },
      after: { status: body.status },
      reason: body.reason?.trim() || null,
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
}
