import type { ReactNode } from 'react';
import atlasMap from './assets/atlas-map.webp';

type IconName = 'settings' | 'calendar' | 'books' | 'timeline' | 'repeat' | 'clipboard' | 'chevron' | 'arrow' | 'back' | 'check';

/** Shared, lightweight outline icons. Decorative; buttons retain text labels. */
export function AtlasIcon({ name, className = 'atlas-icon' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    settings: <><path d="M12.2 2.5h-.4a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.45.26a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.2.35a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.73v.52a2 2 0 0 1-1 1.74l-.15.08a2 2 0 0 0-.73 2.73l.2.35a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.45.26a2 2 0 0 1 1 1.73v.18a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.45-.26a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.2-.35a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.52a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.2-.35a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.45-.26a2 2 0 0 1-1-1.73V4.5a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12.5" r="3"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></>,
    books: <><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/></>,
    timeline: <><path d="M6.5 12h3m5 0h3"/><circle cx="4" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="20" cy="12" r="2.5"/></>,
    repeat: <><path d="M3 10a9 9 0 1 1 2 9M3 4v6h6"/></>,
    clipboard: <><rect x="5" y="5" width="14" height="16" rx="2"/><rect x="8" y="3" width="8" height="5" rx="1" fill="var(--surface)"/><path d="m8 14 3 3 5-6"/></>,
    chevron: <path d="m9 5 7 7-7 7"/>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    back: <path d="M20 12H4m6-6-6 6 6 6"/>,
    check: <path d="m4 12 5 5L20 6"/>,
  };
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

/** One decorative engraving shared by every chapter and course. */
export function MapBanner({ compact = false, children }: { compact?: boolean; children?: ReactNode }) {
  return <div className={`map-banner${compact ? ' map-banner-compact' : ''}`}>
    <img src={atlasMap} alt="" aria-hidden="true" />
    {children}
  </div>;
}
