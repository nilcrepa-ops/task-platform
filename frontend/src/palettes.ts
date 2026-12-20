import type { PriorityLevel, StageCategory } from './types'

export const PRIORITY_PALETTE: Record<
  PriorityLevel,
  { card: string; badge: string; label: string }
> = {
  P0: {
    card: 'border-rose-300 bg-rose-50/90 hover:border-rose-400',
    badge: 'bg-rose-600 text-white',
    label: 'P0 · Urgent',
  },
  P1: {
    card: 'border-amber-300 bg-amber-50/90 hover:border-amber-400',
    badge: 'bg-amber-500 text-white',
    label: 'P1 · High',
  },
  P2: {
    card: 'border-sky-300 bg-sky-50/90 hover:border-sky-400',
    badge: 'bg-sky-600 text-white',
    label: 'P2 · Normal',
  },
  P3: {
    card: 'border-slate-300 bg-slate-50/90 hover:border-slate-400',
    badge: 'bg-slate-500 text-white',
    label: 'P3 · Low',
  },
}

export const STAGE_PALETTE: Record<
  StageCategory,
  { headerBg: string; dot: string; pill: string; dropRing: string }
> = {
  intake: {
    headerBg: 'bg-slate-100 border-slate-200',
    dot: '#475569',
    pill: 'bg-slate-600 text-white',
    dropRing: 'ring-slate-400 bg-slate-100/70',
  },
  ready: {
    headerBg: 'bg-indigo-50 border-indigo-200',
    dot: '#4f46e5',
    pill: 'bg-indigo-600 text-white',
    dropRing: 'ring-indigo-400 bg-indigo-50/70',
  },
  active: {
    headerBg: 'bg-violet-50 border-violet-200',
    dot: '#7c3aed',
    pill: 'bg-violet-600 text-white',
    dropRing: 'ring-violet-400 bg-violet-50/70',
  },
  waiting: {
    headerBg: 'bg-teal-50 border-teal-200',
    dot: '#0d9488',
    pill: 'bg-teal-600 text-white',
    dropRing: 'ring-teal-400 bg-teal-50/70',
  },
  done: {
    headerBg: 'bg-emerald-50 border-emerald-200',
    dot: '#059669',
    pill: 'bg-emerald-600 text-white',
    dropRing: 'ring-emerald-400 bg-emerald-50/70',
  },
}
