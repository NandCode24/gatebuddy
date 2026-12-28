'use client';

import { BookOpen, Timer, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useGateBuddy } from '@/context/GateBuddyContext';

const NAV_ITEMS = [
  { href: '/', label: 'Focus', Icon: Timer },
  { href: '/syllabus', label: 'Syllabus', Icon: BookOpen },
  { href: '/challenges', label: 'Compete', Icon: Trophy },
  { href: '/friends', label: 'Friends', Icon: Users },
];

export function BottomNav() {
  const pathname = usePathname();
  const { authStage, friendRequests, toastMessage } = useGateBuddy();

  return (
    <>
      {toastMessage && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md pointer-events-none">
          <div className="rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-semibold px-4 py-2.5 shadow-lg text-center">
            {toastMessage}
          </div>
        </div>
      )}

      {authStage === 'ready' && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#FAF9F6]/95 dark:bg-[#0C0D10]/95 backdrop-blur border-t border-stone-200 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-md mx-auto flex items-center justify-around h-16">
            {NAV_ITEMS.map(({ href, label, Icon }) => {
              const active = pathname === href;
              const showBadge = href === '/friends' && friendRequests.length > 0;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`relative flex flex-col items-center justify-center gap-1 px-4 py-1.5 rounded-xl transition-colors ${
                    active
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                  }`}>
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.8} />
                  <span className="text-[11px] font-semibold">{label}</span>
                  {showBadge && (
                    <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-rose-500" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
