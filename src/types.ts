export type ColorKey =
  | 'blue'
  | 'rose'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'cyan'
  | 'orange'
  | 'teal'

export type DeliveryMode = 'offline' | 'zoom'
export type BillingUnit = 'buoi' | 'ca'
export type SessionStatus = 'normal' | 'makeup' | 'absent'
export type SessionTypeFilter = 'normal_1' | 'double_2' | 'makeup' | 'absent'
export type PaymentDisplayMode = 'zalo_only' | 'bank_text' | 'qr_image'
export type QrSize = 'sm' | 'md' | 'lg'
export type RingtoneId = 'chime' | 'bell' | 'digital' | 'melody' | 'silent'

export interface NotificationSettings {
  enabled: boolean
  minutesBefore: number
  ringtone: RingtoneId
  volume: number
  repeatCount: number
  vibrate: boolean
  tuitionReminderEnabled: boolean
  tuitionReminderDays: number[]
  tuitionReminderHour: number
}

export interface Student {
  id: string
  name: string
  subject: string
  deliveryMode: DeliveryMode
  billingUnit: BillingUnit
  defaultRate: number
  defaultScheduleLabel: string
  defaultLocation?: string
  color: ColorKey
  notes?: string
}

export interface LessonSession {
  id: string
  studentId: string
  date: string
  startMinute: number
  durationMinutes: number
  units: number
  status: SessionStatus
  location?: string
  rateOverride?: number
  makeupForDate?: string
  note?: string
  reminderMinutesOverride?: number | 'off'
}

export interface PaymentMethodProfile {
  id: string
  label: string
  type: 'bank_text' | 'qr_image'
  bankName?: string
  accountNumber?: string
  accountHolder?: string
  qrImageDataUrl?: string
  qrCaption?: string
}

export interface TemplateConfig {
  appName?: string
  appIconDataUrl?: string
  centerName: string
  address: string
  zaloContact: string
  showZaloLine: boolean
  defaultDuePattern: string
  closingText: string
  defaultPaymentDisplayMode: PaymentDisplayMode
  defaultPaymentMethodId?: string
  defaultQrSize: QrSize
}

export interface PaymentStatusRecord {
  paid: boolean
  paidAt?: string
  amount?: number
  note?: string
}

export interface CalendarFilters {
  studentIds: string[]
  subjects: string[]
  deliveryModes: DeliveryMode[]
  billingUnits: BillingUnit[]
  sessionTypes: SessionTypeFilter[]
  locations: string[]
  searchQuery: string
}

export interface NoticeData {
  centerName: string
  address: string
  month: number
  year: number
  subject: string
  studentName: string
  unitPriceLabel: string
  unitPrice: number
  datesLabel: string
  datesText: string
  countLabel: string
  countSubLabel: string
  countDisplay: string
  totalAmount: number
  transferContent: string
  dueDateText: string
  zaloContact: string
  showZaloLine: boolean
  paymentDisplayMode: PaymentDisplayMode
  bankInfoText: string
  qrImageDataUrl: string
  qrCaption: string
  qrSize: QrSize
  closingText: string
}

export interface AppState {
  students: Student[]
  sessions: LessonSession[]
  locations: string[]
  subjects: string[]
  paymentMethods: PaymentMethodProfile[]
  template: TemplateConfig
  notifications: NotificationSettings
  payments: Record<string, PaymentStatusRecord>
}
