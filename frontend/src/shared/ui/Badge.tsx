import type { ReactNode } from 'react';

type BadgeTone =
  | 'slate'
  | 'red'
  | 'amber'
  | 'emerald'
  | 'indigo'
  | 'violet'
  | 'sky';

const TONE_STYLES: Record<BadgeTone, string> = {
  slate:
    'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-soft)]',
  red: 'bg-[var(--high-bg)] text-[var(--high-fg)] border-[var(--high-border)]',
  amber: 'bg-[var(--med-bg)] text-[var(--med-fg)] border-[var(--med-border)]',
  emerald:
    'bg-[var(--low-bg)] text-[var(--low-fg)] border-[var(--low-border)]',
  indigo: 'bg-[var(--ana-bg)] text-[var(--ana-fg)] border-[var(--ana-border)]',
  violet: 'bg-[var(--ana-bg)] text-[var(--ana-fg)] border-[var(--ana-border)]',
  sky: 'bg-[var(--sky-bg)] text-[var(--sky-fg)] border-[var(--sky-border)]',
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = 'slate', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${TONE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
