import type { ColorKey, LessonSession } from '../types'

export interface ToneStyle {
  bg: string
  border: string
  text: string
  subText: string
  badgeBg: string
  badgeText: string
  borderStyle: 'solid' | 'dashed' | 'dotted'
  lineThrough?: boolean
}

export interface ColorTheme {
  key: ColorKey
  label: string
  swatch: string
  double: ToneStyle
  normal: ToneStyle
  makeup: ToneStyle
  absent: ToneStyle
}

export const COLOR_THEMES: Record<ColorKey, ColorTheme> = {
  blue: {
    key: 'blue',
    label: 'Xanh dương',
    swatch: '#2563eb',
    double: {
      bg: '#1d4ed8',
      border: '#1e3a8a',
      text: '#ffffff',
      subText: '#dbeafe',
      badgeBg: '#1e40af',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#dbeafe',
      border: '#3b82f6',
      text: '#1e3a8a',
      subText: '#1d4ed8',
      badgeBg: '#bfdbfe',
      badgeText: '#1e40af',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#eff6ff',
      border: '#93c5fd',
      text: '#1d4ed8',
      subText: '#3b82f6',
      badgeBg: '#dbeafe',
      badgeText: '#2563eb',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#f8fbff',
      border: '#bfdbfe',
      text: '#93c5fd',
      subText: '#93c5fd',
      badgeBg: '#eff6ff',
      badgeText: '#60a5fa',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  rose: {
    key: 'rose',
    label: 'Hồng cánh sen',
    swatch: '#e11d48',
    double: {
      bg: '#be123c',
      border: '#881337',
      text: '#ffffff',
      subText: '#ffe4e6',
      badgeBg: '#9f1239',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#ffe4e6',
      border: '#f43f5e',
      text: '#881337',
      subText: '#be123c',
      badgeBg: '#fecdd3',
      badgeText: '#9f1239',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#fff1f2',
      border: '#fda4af',
      text: '#be123c',
      subText: '#e11d48',
      badgeBg: '#ffe4e6',
      badgeText: '#e11d48',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#fff8f8',
      border: '#fecdd3',
      text: '#fda4af',
      subText: '#fda4af',
      badgeBg: '#fff1f2',
      badgeText: '#fb7185',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  emerald: {
    key: 'emerald',
    label: 'Xanh ngọc lục',
    swatch: '#059669',
    double: {
      bg: '#047857',
      border: '#064e3b',
      text: '#ffffff',
      subText: '#d1fae5',
      badgeBg: '#065f46',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#d1fae5',
      border: '#10b981',
      text: '#064e3b',
      subText: '#047857',
      badgeBg: '#a7f3d0',
      badgeText: '#065f46',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#ecfdf5',
      border: '#6ee7b7',
      text: '#047857',
      subText: '#059669',
      badgeBg: '#d1fae5',
      badgeText: '#059669',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#f6fefb',
      border: '#a7f3d0',
      text: '#6ee7b7',
      subText: '#6ee7b7',
      badgeBg: '#ecfdf5',
      badgeText: '#34d399',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  violet: {
    key: 'violet',
    label: 'Tím oải hương',
    swatch: '#7c3aed',
    double: {
      bg: '#6d28d9',
      border: '#4c1d95',
      text: '#ffffff',
      subText: '#ede9fe',
      badgeBg: '#5b21b6',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#ede9fe',
      border: '#8b5cf6',
      text: '#4c1d95',
      subText: '#6d28d9',
      badgeBg: '#ddd6fe',
      badgeText: '#5b21b6',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#f5f3ff',
      border: '#c4b5fd',
      text: '#6d28d9',
      subText: '#7c3aed',
      badgeBg: '#ede9fe',
      badgeText: '#7c3aed',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#faf8ff',
      border: '#ddd6fe',
      text: '#c4b5fd',
      subText: '#c4b5fd',
      badgeBg: '#f5f3ff',
      badgeText: '#a78bfa',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  amber: {
    key: 'amber',
    label: 'Vàng hổ phách',
    swatch: '#d97706',
    double: {
      bg: '#b45309',
      border: '#78350f',
      text: '#ffffff',
      subText: '#fef3c7',
      badgeBg: '#92400e',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#fef3c7',
      border: '#f59e0b',
      text: '#78350f',
      subText: '#b45309',
      badgeBg: '#fde68a',
      badgeText: '#92400e',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#fffbeb',
      border: '#fcd34d',
      text: '#b45309',
      subText: '#d97706',
      badgeBg: '#fef3c7',
      badgeText: '#d97706',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#fffdf5',
      border: '#fde68a',
      text: '#fcd34d',
      subText: '#fcd34d',
      badgeBg: '#fffbeb',
      badgeText: '#fbbf24',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  cyan: {
    key: 'cyan',
    label: 'Xanh biển sáng',
    swatch: '#0891b2',
    double: {
      bg: '#0e7490',
      border: '#164e63',
      text: '#ffffff',
      subText: '#cffafe',
      badgeBg: '#155e75',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#cffafe',
      border: '#06b6d4',
      text: '#164e63',
      subText: '#0e7490',
      badgeBg: '#a5f3fc',
      badgeText: '#155e75',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#ecfeff',
      border: '#67e8f9',
      text: '#0e7490',
      subText: '#0891b2',
      badgeBg: '#cffafe',
      badgeText: '#0891b2',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#f5feff',
      border: '#a5f3fc',
      text: '#67e8f9',
      subText: '#67e8f9',
      badgeBg: '#ecfeff',
      badgeText: '#22d3ee',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  orange: {
    key: 'orange',
    label: 'Cam san hô',
    swatch: '#ea580c',
    double: {
      bg: '#c2410c',
      border: '#7c2d12',
      text: '#ffffff',
      subText: '#ffedd5',
      badgeBg: '#9a3412',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#ffedd5',
      border: '#f97316',
      text: '#7c2d12',
      subText: '#c2410c',
      badgeBg: '#fed7aa',
      badgeText: '#9a3412',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#fff7ed',
      border: '#fdba74',
      text: '#c2410c',
      subText: '#ea580c',
      badgeBg: '#ffedd5',
      badgeText: '#ea580c',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#fffbf6',
      border: '#fed7aa',
      text: '#fdba74',
      subText: '#fdba74',
      badgeBg: '#fff7ed',
      badgeText: '#fb923c',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
  teal: {
    key: 'teal',
    label: 'Xanh mòng két',
    swatch: '#0d9488',
    double: {
      bg: '#0f766e',
      border: '#134e4a',
      text: '#ffffff',
      subText: '#ccfbf1',
      badgeBg: '#115e59',
      badgeText: '#ffffff',
      borderStyle: 'solid',
    },
    normal: {
      bg: '#ccfbf1',
      border: '#14b8a6',
      text: '#134e4a',
      subText: '#0f766e',
      badgeBg: '#99f6e4',
      badgeText: '#115e59',
      borderStyle: 'solid',
    },
    makeup: {
      bg: '#f0fdfa',
      border: '#5eead4',
      text: '#0f766e',
      subText: '#0d9488',
      badgeBg: '#ccfbf1',
      badgeText: '#0d9488',
      borderStyle: 'dashed',
    },
    absent: {
      bg: '#f7fefd',
      border: '#99f6e4',
      text: '#5eead4',
      subText: '#5eead4',
      badgeBg: '#f0fdfa',
      badgeText: '#2dd4bf',
      borderStyle: 'dotted',
      lineThrough: true,
    },
  },
}

export const COLOR_LIST: ColorTheme[] = Object.values(COLOR_THEMES)

export function getSessionTone(colorKey: ColorKey, session: Pick<LessonSession, 'status' | 'units'>): ToneStyle {
  const theme = COLOR_THEMES[colorKey] ?? COLOR_THEMES.blue
  if (session.status === 'absent') return theme.absent
  if (session.status === 'makeup') return theme.makeup
  if (session.units >= 2) return theme.double
  return theme.normal
}
