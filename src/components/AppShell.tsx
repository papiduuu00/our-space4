"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  CalendarDays,
  ShoppingCart,
  ChefHat,
  NotebookPen,
  Images,
  Target,
  Settings,
  LogOut,
  MoreHorizontal,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Avatar } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SettingsModal } from "@/components/SettingsModal";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
};

const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/shopping", label: "Shopping", icon: ShoppingCart },
  { href: "/meals", label: "Cookbook", icon: ChefHat },
  { href: "/notes", label: "Notes", icon: NotebookPen },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/goals", label: "Goals", icon: Target },
];

const BOTTOM = NAV.slice(0, 4); // Home, Calendar, Shopping, Cookbook
const MORE = NAV.slice(4); // Notes, Gallery, Goals

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function useSignOut() {
  const router = useRouter();
  return async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isActive = useIsActive();
  const signOut = useSignOut();
  const { me } = useSession();

  return (
    <div className="flex min-h-dvh flex-col">
      {/* ---- Top bar ---- */}
      <header className="sticky top-0 z-30 bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:px-6 md:py-4 lg:gap-3">
          <BrandMark />

          {/* Pill navigation (tablet & up) */}
          <nav
            aria-label="Primary"
            className="hidden min-w-0 flex-1 justify-center md:flex"
          >
            <div className="segmented no-scrollbar max-w-full overflow-x-auto">
              {NAV.map((item) => (
                <PillLink
                  key={item.href}
                  item={item}
                  active={isActive(item.href)}
                />
              ))}
            </div>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0 lg:gap-2">
            <ThemeToggle variant="icon" />
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              title="Settings"
              className="icon-btn"
            >
              <Settings size={17} />
            </button>
            <button
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="icon-btn hidden lg:inline-grid"
            >
              <LogOut size={17} />
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label="Your profile"
              className="hidden rounded-full ring-1 ring-[var(--color-line)] lg:inline-flex"
            >
              <Avatar profile={me} size={40} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-32 sm:px-6 md:pt-6 md:pb-12">
        {children}
      </main>

      {/* ---- Mobile floating nav ---- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        aria-label="Primary"
      >
        <div
          className="mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-full border bg-surface/90 p-1.5 backdrop-blur-xl"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          {BOTTOM.map((item) => (
            <BottomLink
              key={item.href}
              item={item}
              active={isActive(item.href)}
            />
          ))}
          <BottomButton
            label="More"
            icon={MoreHorizontal}
            active={MORE.some((m) => isActive(m.href))}
            onClick={() => setMoreOpen(true)}
          />
        </div>
      </nav>

      {/* ---- "More" sheet (mobile) ---- */}
      {moreOpen && (
        <MoreSheet
          onClose={() => setMoreOpen(false)}
          onSettings={() => {
            setMoreOpen(false);
            setSettingsOpen(true);
          }}
          onSignOut={signOut}
          isActive={isActive}
        />
      )}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

function BrandMark() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      <span
        className="grid h-10 w-10 place-items-center rounded-full"
        style={{
          background: "var(--color-primary)",
          color: "var(--color-on-primary)",
        }}
      >
        <span className="text-[13px] font-semibold tracking-tight">K&amp;D</span>
      </span>
      <span className="section-title text-[17px] leading-none text-ink md:hidden xl:inline">
        Our Space
      </span>
    </Link>
  );
}

function PillLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="shrink-0 rounded-full px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors lg:px-4 lg:text-sm"
      style={{
        background: active ? "var(--color-primary)" : "transparent",
        color: active ? "var(--color-on-primary)" : "var(--color-muted)",
      }}
    >
      {item.label}
    </Link>
  );
}

function BottomLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10.5px] font-medium transition-colors"
      style={{
        background: active ? "var(--color-primary)" : "transparent",
        color: active ? "var(--color-on-primary)" : "var(--color-muted)",
      }}
    >
      <Icon size={19} strokeWidth={active ? 2.2 : 1.9} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function BottomButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: NavItem["icon"];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10.5px] font-medium transition-colors"
      style={{
        background: active ? "var(--color-primary)" : "transparent",
        color: active ? "var(--color-on-primary)" : "var(--color-muted)",
      }}
    >
      <Icon size={19} />
      <span>{label}</span>
    </button>
  );
}

function MoreSheet({
  onClose,
  onSettings,
  onSignOut,
  isActive,
}: {
  onClose: () => void;
  onSettings: () => void;
  onSignOut: () => void;
  isActive: (href: string) => boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
      <div
        className="animate-fade-in absolute inset-0 backdrop-blur-[2px]"
        style={{ background: "var(--color-scrim)" }}
        onClick={onClose}
      />
      <div
        ref={ref}
        className="animate-fade-up absolute inset-x-3 bottom-3 rounded-[28px] border bg-surface pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        style={{ boxShadow: "var(--shadow-lg)" }}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <span className="section-title text-lg text-ink">More</span>
          <button onClick={onClose} aria-label="Close" className="icon-btn h-9 w-9">
            <X size={17} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 px-3">
          {MORE.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-sm font-medium"
                style={{
                  background: active ? "var(--color-primary)" : "var(--color-surface-2)",
                  borderColor: active ? "var(--color-primary)" : "var(--color-line)",
                  color: active ? "var(--color-on-primary)" : "var(--color-ink)",
                }}
              >
                <Icon size={20} />
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="mt-2 space-y-2 px-3">
          <div className="flex items-center justify-between rounded-2xl border px-4 py-3">
            <span className="font-medium text-ink">Dark mode</span>
            <ThemeToggle />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onSettings}
              className="flex items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 font-medium text-ink"
            >
              <Settings size={18} /> Settings
            </button>
            <button
              onClick={onSignOut}
              className="flex items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 font-medium"
              style={{ color: "var(--color-danger)" }}
            >
              <LogOut size={18} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
