import type {
  AppState,
  LessonSession,
  NotificationSettings,
  PaymentMethodProfile,
  Student,
  TemplateConfig,
} from '../types'

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  minutesBefore: 0,
  ringtone: 'chime',
  volume: 0.85,
  repeatCount: 2,
  vibrate: true,
  tuitionReminderEnabled: true,
  tuitionReminderDays: [29, 30, 31],
  tuitionReminderHour: 9,
}

export const DEFAULT_TEMPLATE: TemplateConfig = {
  appName: 'Lớp Học Số',
  appIconDataUrl: '',
  centerName: 'CƠ SỞ BỒI DƯỠNG VĂN HÓA LỚP HỌC SỐ',
  address: 'Địa chỉ: Số nhà 2B, Ngõ 14 Hồ Đắc Di – Đống Đa - Hà Nội',
  zaloContact: 'Lê Minh Phương 0857625586/',
  showZaloLine: true,
  defaultDuePattern: '29, 30, 31 tháng {month} năm {year}.',
  closingText: 'Trân trọng cảm ơn quý phụ huynh!',
  defaultPaymentDisplayMode: 'zalo_only',
  defaultPaymentMethodId: undefined,
  defaultQrSize: 'md',
}

export const DEFAULT_LOCATIONS: string[] = [
  'Cơ sở Hồ Đắc Di',
  'Zoom Online',
  'Nhà học sinh',
  'Phòng học tầng 2',
]

export const DEFAULT_SUBJECTS: string[] = [
  'Toán',
  'Vật Lý',
  'Hóa Học',
  'Tiếng Anh',
  'Ngữ Văn',
]

export const DEFAULT_PAYMENT_METHODS: PaymentMethodProfile[] = [
  {
    id: 'pm-bank-default',
    label: 'STK mẫu (chỉnh sửa để dùng)',
    type: 'bank_text',
    bankName: 'Vietcombank',
    accountNumber: '0123456789',
    accountHolder: 'LE MINH PHUONG',
  },
]

export const SEED_STUDENTS: Student[] = [
  {
    id: 'st-phuc',
    name: 'Phúc',
    subject: 'Toán',
    deliveryMode: 'offline',
    billingUnit: 'ca',
    defaultRate: 200000,
    defaultScheduleLabel: 'Các ngày học',
    defaultLocation: 'Cơ sở Hồ Đắc Di',
    color: 'blue',
    notes: "Học gộp ca (mỗi ca 1h30')",
  },
  {
    id: 'st-quynh-hoa',
    name: 'Quỳnh Hoa',
    subject: 'Toán',
    deliveryMode: 'offline',
    billingUnit: 'buoi',
    defaultRate: 200000,
    defaultScheduleLabel: 'Thứ 2 và thứ 4 các ngày',
    defaultLocation: 'Cơ sở Hồ Đắc Di',
    color: 'rose',
    notes: 'Lịch cố định Thứ 2 và Thứ 4',
  },
  {
    id: 'st-ha',
    name: 'Hà',
    subject: 'Toán',
    deliveryMode: 'zoom',
    billingUnit: 'buoi',
    defaultRate: 190000,
    defaultScheduleLabel: 'Các ngày học',
    defaultLocation: 'Zoom Online',
    color: 'emerald',
    notes: 'Dạy online qua Zoom',
  },
]

export const SEED_SESSIONS: LessonSession[] = [
  { id: 's-phuc-02', studentId: 'st-phuc', date: '2026-12-02', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-phuc-05', studentId: 'st-phuc', date: '2026-12-05', startMinute: 15 * 60, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-phuc-06', studentId: 'st-phuc', date: '2026-12-06', startMinute: 15 * 60, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-phuc-10', studentId: 'st-phuc', date: '2026-12-10', startMinute: 17 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },
  { id: 's-phuc-12', studentId: 'st-phuc', date: '2026-12-12', startMinute: 14 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },
  { id: 's-phuc-17', studentId: 'st-phuc', date: '2026-12-17', startMinute: 17 * 60, durationMinutes: 180, units: 2, status: 'absent', location: 'Cơ sở Hồ Đắc Di', note: 'Xin nghỉ' },
  { id: 's-phuc-19', studentId: 'st-phuc', date: '2026-12-19', startMinute: 14 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },
  { id: 's-phuc-24', studentId: 'st-phuc', date: '2026-12-24', startMinute: 17 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },
  { id: 's-phuc-26', studentId: 'st-phuc', date: '2026-12-26', startMinute: 14 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },
  { id: 's-phuc-31', studentId: 'st-phuc', date: '2026-12-31', startMinute: 17 * 60, durationMinutes: 180, units: 2, status: 'normal', location: 'Cơ sở Hồ Đắc Di', note: 'Học gộp 2 ca' },

  { id: 's-hoa-02', studentId: 'st-quynh-hoa', date: '2026-12-02', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-07', studentId: 'st-quynh-hoa', date: '2026-12-07', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-09', studentId: 'st-quynh-hoa', date: '2026-12-09', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-14', studentId: 'st-quynh-hoa', date: '2026-12-14', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-16', studentId: 'st-quynh-hoa', date: '2026-12-16', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-21', studentId: 'st-quynh-hoa', date: '2026-12-21', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'absent', location: 'Cơ sở Hồ Đắc Di', note: 'Nghỉ' },
  { id: 's-hoa-23', studentId: 'st-quynh-hoa', date: '2026-12-23', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-28', studentId: 'st-quynh-hoa', date: '2026-12-28', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },
  { id: 's-hoa-30', studentId: 'st-quynh-hoa', date: '2026-12-30', startMinute: 19 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Cơ sở Hồ Đắc Di' },

  { id: 's-ha-06', studentId: 'st-ha', date: '2026-12-06', startMinute: 19 * 60, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-07', studentId: 'st-ha', date: '2026-12-07', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-13', studentId: 'st-ha', date: '2026-12-13', startMinute: 19 * 60, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-14', studentId: 'st-ha', date: '2026-12-14', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'absent', location: 'Zoom Online', note: 'Nghỉ (bù sang ngày 30)' },
  { id: 's-ha-21', studentId: 'st-ha', date: '2026-12-21', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-27', studentId: 'st-ha', date: '2026-12-27', startMinute: 19 * 60, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-28', studentId: 'st-ha', date: '2026-12-28', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'normal', location: 'Zoom Online' },
  { id: 's-ha-30', studentId: 'st-ha', date: '2026-12-30', startMinute: 17 * 60 + 30, durationMinutes: 90, units: 1, status: 'makeup', location: 'Zoom Online', makeupForDate: '14', note: 'Học bù ngày 14 nghỉ' },
]

export const SEED_APP_STATE: AppState = {
  students: SEED_STUDENTS,
  sessions: SEED_SESSIONS,
  locations: DEFAULT_LOCATIONS,
  subjects: DEFAULT_SUBJECTS,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  template: DEFAULT_TEMPLATE,
  notifications: DEFAULT_NOTIFICATIONS,
  payments: {},
}
