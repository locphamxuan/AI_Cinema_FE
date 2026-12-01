'use client';

import { ReactNode, useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { authService } from '@/services/authService';
import { AREAS, ROLE_LABEL, canEnter, homeAreaOf, type Area } from '@/lib/permissions';
import { loginUrlFor } from '@/lib/safeNext';

export interface AreaGuardProps {
  /** Internal area this route subtree belongs to. */
  area: Area;
  children: ReactNode;
}

const subscribeNoop = () => () => {};

/**
 * Lets into an internal area only the roles allowed there (lib/permissions AREAS). An account that opened another
 * role's area (an old tab, a link, the page left open by the last account) goes straight to its own dashboard; only a
 * role with no area on the web gets a notice with the way to sign in with another account.
 * Mount once per area in `app/(dashboard)/<area>/layout.tsx`.
 */
export function AreaGuard({ area, children }: AreaGuardProps) {
  const router = useRouter();
  const { user, logout } = useAppStore();
  // Avoid hydration mismatch between server-render (no session in SSR) and client-render (session in localStorage).
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  // Right after a reload the store has not restored the session yet; the stored profile decides meanwhile.
  const account = user ?? authService.getStoredUser();
  const signedOut = mounted && !account;
  const allowed = !!account && canEnter(area, account.role);
  const home = homeAreaOf(account?.role);
  const elsewhere = mounted && !!account && !allowed && home ? AREAS[home].path : null;

  // Without a session the internal areas have one way in: the sign-in screen, which brings the browser back here.
  useEffect(() => {
    if (signedOut) router.replace(loginUrlFor(`${window.location.pathname}${window.location.search}`));
  }, [signedOut, router]);

  // Signed in to another area: open this account's own dashboard instead of an error page.
  useEffect(() => {
    if (elsewhere) router.replace(elsewhere);
  }, [elsewhere, router]);

  if (!mounted || signedOut || elsewhere) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (allowed) return <>{children}</>;

  const signIn = () => {
    logout();
    router.push('/login');
  };

  // Only a role with no area on the web (a Member, a Studio) gets here: the website is not theirs.
  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-card border border-warning/25 rounded-2xl p-8 shadow-xl text-center space-y-6">
        <div>
          <h2 className="text-lg font-bold text-foreground mb-2">Bạn không có quyền vào trang này</h2>
          <p className="text-sm text-muted-foreground">
            Trang {AREAS[area].label} không dành cho vai trò {ROLE_LABEL[account?.role ?? 'user']}.
          </p>
        </div>
        <button
          type="button"
          onClick={signIn}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
        >
          Đăng nhập bằng tài khoản khác
        </button>
      </div>
    </div>
  );
}
