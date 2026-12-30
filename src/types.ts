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
}

export interface TemplateConfig {
  centerName: string
  address: string
  zaloContact: string
  defaultDuePattern: string
  closingText: string
}

export interface PaymentStatusRecord {
  paid: boolean
  paidAt?: string
  amount?: number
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
  closingText: string
}

export interface AppState {
  students: Student[]
  sessions: LessonSession[]
  locations: string[]
  template: TemplateConfig
  payments: Record<string, PaymentStatusRecord>
}
