"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoutButton } from "@/app/admin/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";

const PRIMARY_NAV = [
  { href: "/admin", label: "Tổng quan" },
  { href: "/admin/submissions", label: "Duyệt tỉ số" },
  { href: "/admin/matches", label: "Quản lý trận" },
  { href: "/admin/progress", label: "Tiến độ" },
  { href: "/admin/fund", label: "Quỹ CLB" },
];

const SECONDARY_NAV = [
  { href: "/admin/teams", label: "Đội & Tuyển thủ" },
  { href: "/admin/schedule", label: "Sinh lịch & Kỳ" },
  { href: "/admin/forfeits", label: "Đóng kỳ & Xử thua" },
  { href: "/admin/handicap", label: "Bảng chấp" },
  { href: "/admin/ratings", label: "Điểm cuối mùa" },
  { href: "/admin/settings", label: "Cấu hình mùa giải" },
  { href: "/admin/audit", label: "Nhật ký thao tác" },
  { href: "/admin/data", label: "Xuất Excel (.xlsx)" },
];

const ALL_NAV = [...PRIMARY_NAV, ...SECONDARY_NAV];

export function AdminHeader({
  adminLabel,
  pendingCount = 0,
}: {
  adminLabel: string;
  pendingCount?: number;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const currentLabel =
    ALL_NAV.find((i) => i.href === pathname)?.label ?? "Quản trị";
  const isSecondaryActive = SECONDARY_NAV.some((i) => i.href === pathname);

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/logo-legend-chicks-cup.png"
            alt="Logo Legend Chicks Cup 2026"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[var(--brand-navy)] dark:text-[var(--brand-yellow)]">
              Quản trị giải đấu
            </p>
            <p className="truncate text-xs text-[var(--text-muted)]">
              {adminLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="hidden h-10 items-center rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand-purple)] hover:text-[var(--text-main)] sm:inline-flex"
          >
            Trang công khai
          </Link>
          <ThemeToggle />
          <LogoutButton />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Mở menu Admin"
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs font-bold md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Chỉ báo trang hiện tại trên mobile */}
      {!mobileOpen && (
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)]/60 px-4 py-1.5 text-xs md:hidden">
          <span className="font-bold text-[var(--brand-purple)] dark:text-[var(--brand-yellow)]">
            {currentLabel}
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="font-semibold text-[var(--text-muted)] underline"
          >
            Danh mục Admin ▾
          </button>
        </div>
      )}

      {/* Menu lưới 2 cột trên mobile */}
      {mobileOpen && (
        <nav
          aria-label="Menu Admin di động"
          className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 md:hidden"
        >
          {ALL_NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-xs font-bold transition ${
                  active
                    ? "bg-[var(--brand-purple)] text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-main)]"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/admin/submissions" && pendingCount > 0 && (
                  <span className="rounded-full bg-[var(--brand-orange)] px-1.5 py-0.2 text-[10px] text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      )}

      {/* Menu 1 hàng gọn gàng trên máy tính */}
      <nav
        aria-label="Điều hướng Admin"
        className="mx-auto hidden max-w-7xl items-center gap-2 px-4 pb-2.5 sm:px-6 md:flex lg:px-8"
      >
        {PRIMARY_NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[var(--brand-purple)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-main)] hover:border-[var(--brand-purple)]"
              }`}
            >
              <span>{item.label}</span>
              {item.href === "/admin/submissions" && pendingCount > 0 && (
                <span className="rounded-full bg-[var(--brand-orange)] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                  {pendingCount}
                </span>
              )}
            </Link>
          );
        })}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              isSecondaryActive
                ? "bg-[var(--brand-purple)] text-white"
                : "border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-main)] hover:border-[var(--brand-purple)]"
            }`}
          >
            <span>Thiết lập &amp; Khác</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {moreOpen && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-52 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 shadow-lg">
              {SECONDARY_NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`block rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[var(--brand-purple)] text-white"
                        : "text-[var(--text-main)] hover:bg-[var(--bg-page)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
