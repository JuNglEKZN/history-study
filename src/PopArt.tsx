import type { ReactNode } from 'react';

// Shared vector ornaments; no topic-specific artwork and no icon-font dependency.
type IconName = 'settings' | 'calendar' | 'books' | 'timeline' | 'repeat' | 'clipboard' | 'chevron' | 'arrow' | 'check';
export function ComicIcon({ name, className }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    settings: <><path d="m9 3-.8 2.5L5.5 5 4 7.6l1.6 2-.3 2.8-2.3 1.2 1.2 3 2.7-.2 2 1.6.1 3h3.5l.8-2.6 2.6-1 2.5 1.2 2-2.7-1.6-2.2.3-2.8 2.4-1.3-1.5-3-2.7.4-2-1.7L13.5 3Z"/><circle cx="12" cy="12" r="3.1"/></>,
    calendar: <><rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M7.5 3v5m9-5v5M4 10h16"/></>,
    books: <><path d="m3 8 9-5 9 5-9 5-9-5Z"/><path d="M3 8v4l9 5 9-5V8M3 14v4l9 4 9-4v-4"/></>,
    timeline: <><path d="M5 12h14"/><circle cx="4.5" cy="12" r="2.5" fill="var(--surface)"/><circle cx="12" cy="12" r="2.5" fill="var(--surface)"/><circle cx="19.5" cy="12" r="2.5" fill="var(--surface)"/></>,
    repeat: <><path d="M4 9a9 9 0 1 1 1 10M4 3v6h6"/></>,
    clipboard: <><rect x="5" y="5" width="14" height="16" rx="2"/><rect x="8" y="3" width="8" height="5" rx="1" fill="var(--surface)"/><path d="m8 14 3 3 5-6"/></>,
    chevron: <path d="m9 5 7 7-7 7"/>,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
    check: <path d="m4 12 5 5L20 6"/>,
  };
  return <svg className={className ?? 'comic-icon'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

export function BurstBadge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`burst-badge ${className}`}>
    <svg viewBox="0 0 128 88" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M5 40 27 30 16 13 43 20 52 3 67 19 88 4 90 23 119 14 106 35 125 46 103 55 113 76 86 69 75 85 60 71 38 84 35 65 9 72 24 52Z" fill="var(--sun)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round"/>
    </svg>
    <span>{children}</span>
  </span>;
}

export function ActionRays() {
  return <svg className="action-rays" viewBox="0 0 46 64" aria-hidden="true" focusable="false"><path d="M34 31 12 2 5 8 30 37ZM28 43 2 28 1 38 27 48ZM29 52 3 51 9 61 29 57Z" fill="var(--sun)" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round"/></svg>;
}
