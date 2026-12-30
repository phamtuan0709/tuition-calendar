import type { LessonSession, NotificationSettings, RingtoneId, Student } from '../types'
import { formatMinutes } from './tuition'

export interface RingtoneOption {
  id: RingtoneId
  label: string
  description: string
}

export const RINGTONE_OPTIONS: RingtoneOption[] = [
  { id: 'chime', label: 'Chuông êm dịu', description: 'Nhẹ nhàng, dễ nghe như lịch iPhone' },
  { id: 'bell', label: 'Chuông báo rõ', description: 'Âm chuông ngân rõ, khó bỏ lỡ' },
  { id: 'digital', label: 'Bíp hiện đại', description: 'Nhịp bíp nhanh gọn kiểu nhắc lịch' },
  { id: 'melody', label: 'Giai điệu vui', description: 'Hợp âm 4 nốt tươi sáng' },
  { id: 'silent', label: 'Im lặng', description: 'Chỉ hiện thông báo, không phát chuông' },
]

export const REMINDER_PRESETS: { minutes: number; label: string }[] = [
  { minutes: 0, label: 'Đúng giờ vào ca' },
  { minutes: 5, label: 'Trước 5 phút' },
  { minutes: 10, label: 'Trước 10 phút' },
  { minutes: 15, label: 'Trước 15 phút' },
  { minutes: 30, label: 'Trước 30 phút' },
  { minutes: 60, label: 'Trước 1 tiếng' },
]

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtor()
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

interface ToneNote {
  freq: number
  start: number
  dur: number
  type: OscillatorType
  gainScale?: number
}

function getRingtoneNotes(ringtone: RingtoneId): ToneNote[] {
  switch (ringtone) {
    case 'chime':
      return [
        { freq: 587.33, start: 0, dur: 0.28, type: 'sine' },
        { freq: 880, start: 0.16, dur: 0.45, type: 'sine' },
      ]
    case 'bell':
      return [
        { freq: 1046.5, start: 0, dur: 0.55, type: 'triangle' },
        { freq: 2093, start: 0, dur: 0.35, type: 'sine', gainScale: 0.35 },
        { freq: 1046.5, start: 0.35, dur: 0.55, type: 'triangle' },
      ]
    case 'digital':
      return [
        { freq: 987.77, start: 0, dur: 0.12, type: 'square', gainScale: 0.35 },
        { freq: 1318.5, start: 0.16, dur: 0.12, type: 'square', gainScale: 0.35 },
        { freq: 987.77, start: 0.32, dur: 0.12, type: 'square', gainScale: 0.35 },
        { freq: 1318.5, start: 0.48, dur: 0.2, type: 'square', gainScale: 0.35 },
      ]
    case 'melody':
      return [
        { freq: 523.25, start: 0, dur: 0.18, type: 'sine' },
        { freq: 659.25, start: 0.15, dur: 0.18, type: 'sine' },
        { freq: 783.99, start: 0.3, dur: 0.18, type: 'sine' },
        { freq: 1046.5, start: 0.45, dur: 0.42, type: 'sine' },
      ]
    case 'silent':
    default:
      return []
  }
}

export function playRingtone(
  ringtone: RingtoneId,
  volume = 0.85,
  repeatCount = 1,
  vibrate = false,
): void {
  if (vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([220, 120, 220])
    } catch {
      // Ignore vibration errors
    }
  }
  if (ringtone === 'silent') return
  const ctx = getAudioContext()
  if (!ctx) return

  const notes = getRingtoneNotes(ringtone)
  if (notes.length === 0) return

  const safeVol = Math.max(0.05, Math.min(1, volume)) * 0.45
  const repeats = Math.max(1, Math.min(4, repeatCount))
  const patternLength = 1.05
  const baseTime = ctx.currentTime + 0.02

  for (let r = 0; r < repeats; r++) {
    const offset = r * patternLength
    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = note.type
      osc.frequency.setValueAtTime(note.freq, baseTime + offset + note.start)

      const peak = safeVol * (note.gainScale ?? 1)
      const startAt = baseTime + offset + note.start
      gain.gain.setValueAtTime(0.0001, startAt)
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + note.dur)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(startAt)
      osc.stop(startAt + note.dur + 0.03)
    }
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function requestSystemNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag?: string,
  iconUrl?: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission !== 'granted') return false

  const icon = iconUrl?.trim() || './icon-192.png'
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon,
          badge: './icon-192.png',
          tag,
          requireInteraction: true,
        })
        return true
      }
    }
    new Notification(title, { body, icon, tag })
    return true
  } catch {
    return false
  }
}

export function getEffectiveReminderMinutes(
  session: LessonSession,
  settings: NotificationSettings,
): number | null {
  if (!settings.enabled) return null
  if (session.status === 'absent') return null
  if (session.reminderMinutesOverride === 'off') return null
  if (typeof session.reminderMinutesOverride === 'number') {
    return Math.max(0, session.reminderMinutesOverride)
  }
  return Math.max(0, settings.minutesBefore)
}

export function getSessionStartDate(session: LessonSession): Date {
  const [y, m, d] = session.date.split('-').map(Number)
  const h = Math.floor(session.startMinute / 60)
  const min = session.startMinute % 60
  return new Date(y, (m || 1) - 1, d || 1, h, min, 0, 0)
}

function formatIcsDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
}

function escapeIcsText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export function buildIcsCalendarFile(
  sessions: LessonSession[],
  studentsMap: Map<string, Student>,
  settings: NotificationSettings,
  monthFilter?: { year: number; month: number },
): string {
  const prefix = monthFilter
    ? `${monthFilter.year}-${String(monthFilter.month).padStart(2, '0')}-`
    : ''

  const list = sessions
    .filter((s) => s.status !== 'absent' && (!prefix || s.date.startsWith(prefix)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute)

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LopHocSo//TuitionCalendar//VI',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Lịch Dạy - Lớp Học Số',
  ]

  for (const s of list) {
    const st = studentsMap.get(s.studentId)
    if (!st) continue
    const startDate = getSessionStartDate(s)
    const endDate = new Date(startDate.getTime() + s.durationMinutes * 60_000)
    const loc = s.location || st.defaultLocation || ''
    const unitTag =
      s.status === 'makeup'
        ? `Học bù${s.makeupForDate ? ` ngày ${s.makeupForDate}` : ''}`
        : s.units >= 2
          ? `${s.units} ca gộp`
          : '1 ca'
    const summary = `Dạy ${st.name} (${st.subject} - ${unitTag})`
    const desc = `${formatMinutes(s.startMinute)}–${formatMinutes(s.startMinute + s.durationMinutes)}${loc ? ` tại ${loc}` : ''}${s.note ? ` | ${s.note}` : ''}`
    const remindMin =
      s.reminderMinutesOverride === 'off'
        ? null
        : typeof s.reminderMinutesOverride === 'number'
          ? s.reminderMinutesOverride
          : settings.minutesBefore

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${s.id}@lophocso.local`)
    lines.push(`DTSTART:${formatIcsDateTime(startDate)}`)
    lines.push(`DTEND:${formatIcsDateTime(endDate)}`)
    lines.push(`SUMMARY:${escapeIcsText(summary)}`)
    if (loc) lines.push(`LOCATION:${escapeIcsText(loc)}`)
    lines.push(`DESCRIPTION:${escapeIcsText(desc)}`)
    if (remindMin !== null) {
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push(`DESCRIPTION:${escapeIcsText(summary)}`)
      lines.push(`TRIGGER:-PT${Math.max(0, Math.round(remindMin))}M`)
      lines.push('END:VALARM')
    }
    lines.push('END:VEVENT')
  }

  if (settings.tuitionReminderEnabled && settings.tuitionReminderDays.length > 0 && monthFilter) {
    const daysInMonth = new Date(monthFilter.year, monthFilter.month, 0).getDate()
    for (const day of settings.tuitionReminderDays) {
      if (day < 1 || day > daysInMonth) continue
      const start = new Date(
        monthFilter.year,
        monthFilter.month - 1,
        day,
        settings.tuitionReminderHour,
        0,
        0,
      )
      const end = new Date(start.getTime() + 30 * 60_000)
      const summary = `💰 Nhắc thu học phí tháng ${monthFilter.month}/${monthFilter.year}`
      lines.push('BEGIN:VEVENT')
      lines.push(`UID:tuition-${monthFilter.year}-${monthFilter.month}-${day}@lophocso.local`)
      lines.push(`DTSTART:${formatIcsDateTime(start)}`)
      lines.push(`DTEND:${formatIcsDateTime(end)}`)
      lines.push(`SUMMARY:${escapeIcsText(summary)}`)
      lines.push('DESCRIPTION:Kiểm tra học sinh chưa đóng học phí và gửi phiếu qua Zalo')
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push(`DESCRIPTION:${escapeIcsText(summary)}`)
      lines.push('TRIGGER:-PT0M')
      lines.push('END:VALARM')
      lines.push('END:VEVENT')
    }
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
