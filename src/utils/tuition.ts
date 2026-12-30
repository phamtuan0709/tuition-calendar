import type {
  CalendarFilters,
  LessonSession,
  NoticeData,
  PaymentMethodProfile,
  SessionTypeFilter,
  Student,
  TemplateConfig,
} from '../types'

export const EMPTY_FILTERS: CalendarFilters = {
  studentIds: [],
  subjects: [],
  deliveryModes: [],
  billingUnits: [],
  sessionTypes: [],
  locations: [],
  searchQuery: '',
}

export function countActiveFilters(filters: CalendarFilters): number {
  let n = 0
  if (filters.studentIds.length > 0) n += 1
  if (filters.subjects.length > 0) n += 1
  if (filters.deliveryModes.length > 0) n += 1
  if (filters.billingUnits.length > 0) n += 1
  if (filters.sessionTypes.length > 0) n += 1
  if (filters.locations.length > 0) n += 1
  if (filters.searchQuery.trim().length > 0) n += 1
  return n
}

export const CALENDAR_START_MINUTE = 7 * 60
export const CALENDAR_END_MINUTE = 22 * 60 + 30

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function formatMinutes(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDateISO(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function getStartOfWeekMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() + days)
  return d
}

export function getMonthDaysGrid(year: number, month: number): Date[] {
  const firstDay = new Date(year, month - 1, 1)
  const gridStart = getStartOfWeekMonday(firstDay)
  const days: Date[] = []
  for (let i = 0; i < 42; i++) {
    days.push(addDays(gridStart, i))
  }
  return days
}

export function getDatesInMonthByWeekdays(
  year: number,
  month: number,
  weekdays: number[],
): string[] {
  const results: string[] = []
  const daysInMonth = new Date(year, month, 0).getDate()
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month - 1, day)
    if (weekdays.includes(d.getDay())) {
      results.push(formatDateISO(d))
    }
  }
  return results
}

export function getSessionTypeKey(session: LessonSession): SessionTypeFilter {
  if (session.status === 'absent') return 'absent'
  if (session.status === 'makeup') return 'makeup'
  if (session.units >= 2) return 'double_2'
  return 'normal_1'
}

export function matchesFilters(
  session: LessonSession,
  student: Student | undefined,
  filters: CalendarFilters,
): boolean {
  if (!student) return false

  if (filters.studentIds.length > 0 && !filters.studentIds.includes(session.studentId)) {
    return false
  }
  if (filters.subjects.length > 0 && !filters.subjects.includes(student.subject)) {
    return false
  }
  if (
    filters.deliveryModes.length > 0 &&
    !filters.deliveryModes.includes(student.deliveryMode)
  ) {
    return false
  }
  if (
    filters.billingUnits.length > 0 &&
    !filters.billingUnits.includes(student.billingUnit)
  ) {
    return false
  }
  if (filters.sessionTypes.length > 0) {
    const key = getSessionTypeKey(session)
    if (!filters.sessionTypes.includes(key)) {
      return false
    }
  }
  if (filters.locations.length > 0) {
    const loc = (session.location || student.defaultLocation || '').trim()
    if (!loc || !filters.locations.includes(loc)) {
      return false
    }
  }

  const q = filters.searchQuery.trim().toLowerCase()
  if (q) {
    const haystack = [
      student.name,
      student.subject,
      student.deliveryMode === 'zoom' ? 'zoom online' : 'trực tiếp offline',
      session.location ?? student.defaultLocation ?? '',
      session.note ?? '',
      session.makeupForDate ? `bù ngày ${session.makeupForDate}` : '',
      session.date,
    ]
      .join(' ')
      .toLowerCase()
    if (!haystack.includes(q)) return false
  }

  return true
}

export function getPaymentKey(studentId: string, year: number, month: number): string {
  return `${studentId}_${year}-${String(month).padStart(2, '0')}`
}

export interface StudentMonthSummary {
  sessions: LessonSession[]
  billableSessions: LessonSession[]
  absentSessions: LessonSession[]
  makeupSessions: LessonSession[]
  totalUnits: number
  totalAmount: number
  hasMixedRates: boolean
}

export function summarizeStudentMonth(
  student: Student,
  allSessions: LessonSession[],
  year: number,
  month: number,
  overrideRate?: number,
): StudentMonthSummary {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`
  const sessions = allSessions
    .filter((s) => s.studentId === student.id && s.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute)

  const billableSessions = sessions.filter((s) => s.status !== 'absent')
  const absentSessions = sessions.filter((s) => s.status === 'absent')
  const makeupSessions = billableSessions.filter((s) => s.status === 'makeup')

  let totalUnits = 0
  let totalAmount = 0
  const ratesUsed = new Set<number>()

  for (const s of billableSessions) {
    const rate =
      overrideRate !== undefined
        ? overrideRate
        : s.rateOverride !== undefined
          ? s.rateOverride
          : student.defaultRate
    ratesUsed.add(rate)
    totalUnits += s.units
    totalAmount += s.units * rate
  }

  return {
    sessions,
    billableSessions,
    absentSessions,
    makeupSessions,
    totalUnits,
    totalAmount,
    hasMixedRates: ratesUsed.size > 1,
  }
}

export function formatDuePattern(pattern: string, month: number, year: number): string {
  return pattern
    .replace(/\{month\}/g, String(month))
    .replace(/\{year\}/g, String(year))
}

export function formatPaymentBankText(pm?: PaymentMethodProfile): string {
  if (!pm) return ''
  const parts = [
    pm.bankName?.trim(),
    pm.accountNumber?.trim() ? `STK: ${pm.accountNumber.trim()}` : '',
    pm.accountHolder?.trim() ? `CTK: ${pm.accountHolder.trim()}` : '',
  ].filter(Boolean)
  return parts.join(' – ')
}

export function buildNoticeFromSessions(
  student: Student,
  allSessions: LessonSession[],
  year: number,
  month: number,
  template: TemplateConfig,
  options?: {
    rateOverride?: number
    dueDateText?: string
    paymentMethods?: PaymentMethodProfile[]
  },
): NoticeData {
  const effectiveRate =
    options?.rateOverride !== undefined ? options.rateOverride : student.defaultRate
  const summary = summarizeStudentMonth(student, allSessions, year, month, effectiveRate)

  const dayMap = new Map<number, { units: number; makeupForDates: string[] }>()
  for (const s of summary.billableSessions) {
    const dayNum = Number(s.date.split('-')[2])
    const prev = dayMap.get(dayNum) ?? { units: 0, makeupForDates: [] }
    prev.units += s.units
    if (s.status === 'makeup' && s.makeupForDate) {
      const cleaned = s.makeupForDate.includes('-')
        ? String(Number(s.makeupForDate.split('-').pop()))
        : s.makeupForDate.trim()
      if (cleaned && !prev.makeupForDates.includes(cleaned)) {
        prev.makeupForDates.push(cleaned)
      }
    }
    dayMap.set(dayNum, prev)
  }

  const sortedDays = Array.from(dayMap.entries()).sort((a, b) => a[0] - b[0])
  const unitSet = new Set(sortedDays.map(([, info]) => info.units))

  let datesText = ''
  if (sortedDays.length === 0) {
    datesText = '(Chưa có buổi học)'
  } else if (unitSet.size > 1 || (student.billingUnit === 'ca' && Array.from(unitSet).some((u) => u > 1))) {
    const groups = new Map<number, number[]>()
    for (const [dayNum, info] of sortedDays) {
      const list = groups.get(info.units) ?? []
      list.push(dayNum)
      groups.set(info.units, list)
    }
    const unitWord = student.billingUnit === 'ca' ? 'ca' : 'buổi'
    const parts = Array.from(groups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([u, days]) => `${days.join('-')} (${u} ${unitWord}/ngày)`)
    datesText = parts.join('; ')
  } else {
    datesText = sortedDays.map(([dayNum]) => dayNum).join('-')
  }

  const allMakeupDays = Array.from(
    new Set(sortedDays.flatMap(([, info]) => info.makeupForDates)),
  )
  if (allMakeupDays.length > 0 && sortedDays.length > 0) {
    datesText += ` (học bù ngày ${allMakeupDays.join(', ')} nghỉ)`
  }

  const isCa = student.billingUnit === 'ca'
  const isZoom = student.deliveryMode === 'zoom'

  const unitPriceLabel = isCa
    ? isZoom
      ? "Học phí 1 ca (Zoom - 1h30')"
      : "Học phí 1 ca (1h30')"
    : isZoom
      ? 'Học phí 1 buổi (Zoom)'
      : 'Học phí 1 buổi (1,5h)'

  const countLabel = isCa ? 'Số ca học' : 'Số buổi học'
  const countSubLabel = isCa ? "(Mỗi ca 1h30')" : ''
  const countDisplay =
    summary.totalUnits < 10 && Number.isInteger(summary.totalUnits)
      ? `0${summary.totalUnits}`
      : String(summary.totalUnits)

  const dueDateText =
    options?.dueDateText ?? formatDuePattern(template.defaultDuePattern, month, year)

  const methods = options?.paymentMethods ?? []
  const defaultMethod =
    methods.find((m) => m.id === template.defaultPaymentMethodId) ??
    (template.defaultPaymentDisplayMode === 'qr_image'
      ? methods.find((m) => m.type === 'qr_image')
      : template.defaultPaymentDisplayMode === 'bank_text'
        ? methods.find((m) => m.type === 'bank_text')
        : undefined)

  return {
    centerName: template.centerName,
    address: template.address,
    month,
    year,
    subject: student.subject || 'Toán',
    studentName: student.name,
    unitPriceLabel,
    unitPrice: effectiveRate,
    datesLabel: student.defaultScheduleLabel || 'Các ngày học',
    datesText,
    countLabel,
    countSubLabel,
    countDisplay,
    totalAmount: summary.totalAmount,
    transferContent: `Tiền học tháng ${month} của con ${student.name}`,
    dueDateText,
    zaloContact: template.zaloContact,
    showZaloLine: template.showZaloLine ?? true,
    paymentDisplayMode: template.defaultPaymentDisplayMode ?? 'zalo_only',
    bankInfoText: formatPaymentBankText(
      defaultMethod?.type === 'bank_text' ? defaultMethod : undefined,
    ),
    qrImageDataUrl:
      defaultMethod?.type === 'qr_image' ? (defaultMethod.qrImageDataUrl ?? '') : '',
    qrCaption:
      defaultMethod?.type === 'qr_image'
        ? (defaultMethod.qrCaption ?? 'Quét mã QR chuyển khoản')
        : 'Quét mã QR chuyển khoản',
    qrSize: template.defaultQrSize ?? 'md',
    closingText: template.closingText,
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function generateStandaloneNoticeHtml(data: NoticeData): string {
  const countSub = data.countSubLabel
    ? `<div style="font-size:18px;font-weight:400;margin-top:2px;">${escapeHtml(data.countSubLabel)}</div>`
    : ''

  const qrPx = data.qrSize === 'sm' ? 140 : data.qrSize === 'lg' ? 220 : 178
  const showQr = data.paymentDisplayMode === 'qr_image' && Boolean(data.qrImageDataUrl)
  const showBank = data.paymentDisplayMode === 'bank_text' && Boolean(data.bankInfoText.trim())

  const bankBullet = showBank
    ? `<li>• <i><b>Thông tin chuyển khoản:</b></i> &nbsp;<b>${escapeHtml(data.bankInfoText)}</b></li>`
    : ''

  const zaloBullet = data.showZaloLine
    ? `<li>• <i>Mọi trao đổi riêng về Học phí và ảnh chuyển khoản quý phụ huynh nhắn tin cho zalo: ${escapeHtml(data.zaloContact)}</i></li>`
    : ''

  const qrBlock = showQr
    ? `<div style="flex-shrink:0;text-align:center;margin-left:18px;padding:8px;background:#ffffff;border:1px solid #d6d3cb;border-radius:6px;">
        <img src="${data.qrImageDataUrl}" alt="QR chuyển khoản" style="width:${qrPx}px;height:${qrPx}px;object-fit:contain;display:block;margin:0 auto;" />
        ${data.qrCaption ? `<div style="font-size:15px;font-weight:700;margin-top:6px;color:#222;max-width:${qrPx}px;">${escapeHtml(data.qrCaption)}</div>` : ''}
      </div>`
    : ''

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Thông báo học phí tháng ${data.month}/${data.year} - ${escapeHtml(data.studentName)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tinos:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet" />
<style>
  body { margin: 0; padding: 24px; background: #e5e7eb; display: flex; justify-content: center; }
  .notice {
    width: 820px;
    background: linear-gradient(155deg, #f6f6f3 0%, #eeede8 100%);
    color: #111111;
    font-family: 'Times New Roman', 'Tinos', 'Liberation Serif', Georgia, serif;
    padding: 34px 28px 36px;
    box-sizing: border-box;
    line-height: 1.38;
  }
  .center { text-align: center; }
  .title { font-size: 26px; font-weight: 700; letter-spacing: 0.2px; }
  .addr { font-size: 23px; margin-top: 6px; }
  .heading { font-size: 26px; font-weight: 700; margin-top: 8px; }
  .sub { font-size: 24px; font-weight: 700; margin-top: 14px; }
  .dear { font-size: 24px; font-weight: 700; margin: 12px 0 10px 54px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  td { border: 1.5px solid #222222; padding: 14px 16px; font-size: 23px; font-weight: 700; vertical-align: middle; }
  td.left { width: 36.5%; text-align: center; }
  td.month-cell { text-align: left; vertical-align: top; padding-top: 16px; height: 86px; }
  .footer-flex { display: flex; align-items: flex-start; justify-content: space-between; margin-top: 14px; }
  .bullets { margin: 0; padding: 0; list-style: none; font-size: 22px; flex: 1; }
  .bullets li { margin-bottom: 10px; padding-left: 22px; text-indent: -18px; }
  .red { color: #a12622; }
  .closing { text-align: right; font-size: 23px; font-weight: 700; margin-top: 14px; padding-right: 12px; }
</style>
</head>
<body>
  <div class="notice">
    <div class="center title">${escapeHtml(data.centerName)}</div>
    <div class="center addr">${escapeHtml(data.address)}</div>
    <div class="center heading">THÔNG BÁO</div>
    <div class="center sub">V/v: Thu học phí tháng ${data.month} / ${data.year}</div>
    <div class="dear">Kính gửi: Quý phụ huynh học sinh lớp ${escapeHtml(data.subject)}</div>
    <table>
      <tr>
        <td class="left month-cell">THÁNG ${data.month}/${data.year}</td>
        <td>HỌC SINH : ${escapeHtml(data.studentName.toUpperCase())}</td>
      </tr>
      <tr>
        <td class="left">${escapeHtml(data.unitPriceLabel)}</td>
        <td>${formatCurrency(data.unitPrice)} đồng</td>
      </tr>
      <tr>
        <td class="left">${escapeHtml(data.datesLabel)}</td>
        <td>${escapeHtml(data.datesText)}</td>
      </tr>
      <tr>
        <td class="left">${escapeHtml(data.countLabel)}${countSub}</td>
        <td>${escapeHtml(data.countDisplay)}</td>
      </tr>
      <tr>
        <td class="left">Tổng tiền học</td>
        <td>${formatCurrency(data.totalAmount)} đồng</td>
      </tr>
    </table>
    <div class="footer-flex">
      <ul class="bullets">
        <li>• <i><b>Nội dung ghi:</b></i> &nbsp;<b class="red">${escapeHtml(data.transferContent)}</b></li>
        <li>• <i>Kính nhờ bố/mẹ hoàn thành vào các ngày:</i> &nbsp;<i class="red"><b>${escapeHtml(data.dueDateText)}</b></i></li>
        ${bankBullet}
        ${zaloBullet}
      </ul>
      ${qrBlock}
    </div>
    <div class="closing">${escapeHtml(data.closingText)}</div>
  </div>
</body>
</html>`
}
