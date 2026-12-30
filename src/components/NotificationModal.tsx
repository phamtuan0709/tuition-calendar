import {
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  Play,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { LessonSession, NotificationSettings, RingtoneId, Student } from '../types'
import {
  buildIcsCalendarFile,
  dispatchSystemNotification,
  getNotificationPermissionState,
  playRingtone,
  REMINDER_PRESETS,
  requestSystemNotificationPermission,
  RINGTONE_OPTIONS,
} from '../utils/notifications'

interface NotificationModalProps {
  isOpen: boolean
  settings: NotificationSettings
  sessions: LessonSession[]
  studentsMap: Map<string, Student>
  currentYear: number
  currentMonth: number
  appIconDataUrl?: string
  onSave: (next: NotificationSettings) => void
  onTestInAppBanner: () => void
  onClose: () => void
}

export function NotificationModal(props: NotificationModalProps) {
  if (!props.isOpen) return null
  return <NotificationModalInner key={JSON.stringify(props.settings)} {...props} />
}

function NotificationModalInner({
  settings,
  sessions,
  studentsMap,
  currentYear,
  currentMonth,
  appIconDataUrl,
  onSave,
  onTestInAppBanner,
  onClose,
}: NotificationModalProps) {
  const [form, setForm] = useState<NotificationSettings>(settings)
  const [perm, setPerm] = useState(() => getNotificationPermissionState())
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const showTempStatus = (msg: string) => {
    setStatusMsg(msg)
    window.setTimeout(() => setStatusMsg(null), 3000)
  }

  const handleRequestPermission = async () => {
    const res = await requestSystemNotificationPermission()
    setPerm(res)
    if (res === 'granted') {
      showTempStatus('Đã bật quyền thông báo trên thiết bị!')
    } else if (res === 'denied') {
      showTempStatus('Trình duyệt đang chặn thông báo. Hãy bật lại trong Cài đặt máy.')
    }
  }

  const handleTestNow = async () => {
    playRingtone(form.ringtone, form.volume, 1, form.vibrate)
    onTestInAppBanner()
    if (perm === 'default') {
      const res = await requestSystemNotificationPermission()
      setPerm(res)
    }
    const sent = await dispatchSystemNotification(
      '⏰ Đến giờ dạy học!',
      'Thử nghiệm thông báo nhắc ca dạy từ Lớp Học Số.',
      'tuition-test-alert',
      appIconDataUrl,
    )
    showTempStatus(
      sent
        ? 'Đã gửi thông báo & phát tiếng chuông thử!'
        : 'Đã phát chuông thử (cấp quyền để hiện banner ngoài hệ thống).',
    )
  }

  const handleExportIcs = (scope: 'month' | 'all') => {
    const content = buildIcsCalendarFile(
      sessions,
      studentsMap,
      form,
      scope === 'month' ? { year: currentYear, month: currentMonth } : undefined,
    )
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.download =
      scope === 'month'
        ? `lich-day-thang-${currentMonth}-${currentYear}.ics`
        : 'lich-day-tat-ca.ics'
    a.href = url
    a.click()
    URL.revokeObjectURL(url)
    showTempStatus('Đã tải file .ics! Mở file để thêm báo thức vào Lịch iPhone/Android.')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(form)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Thông báo &amp; Tiếng chuông</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="notification-settings-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {statusMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2.5">
              {form.enabled ? (
                <Bell className="w-5 h-5 text-indigo-600" />
              ) : (
                <BellOff className="w-5 h-5 text-slate-400" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-900">Nhắc lịch khi có ca dạy</div>
                <div className="text-xs text-slate-500">
                  Mặc định báo đúng giờ vào ca (0 phút)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, enabled: !form.enabled })}
              className={`w-12 h-7 rounded-full transition relative cursor-pointer ${
                form.enabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-1 transition-all ${
                  form.enabled ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-700">Quyền thông báo thiết bị</div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  perm === 'granted'
                    ? 'bg-emerald-50 text-emerald-700'
                    : perm === 'denied'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                {perm === 'granted'
                  ? 'Đã cấp quyền'
                  : perm === 'denied'
                    ? 'Đang bị chặn'
                    : perm === 'unsupported'
                      ? 'Chưa hỗ trợ'
                      : 'Chưa bật'}
              </span>
            </div>
            {perm !== 'granted' && perm !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestPermission()}
                className="w-full py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                Cấp quyền hiện thông báo về máy
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              Thời điểm báo nhắc
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {REMINDER_PRESETS.map((opt) => {
                const active = form.minutesBefore === opt.minutes
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setForm({ ...form, minutesBefore: opt.minutes })}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <span>Hoặc tùy chỉnh trước</span>
              <input
                type="number"
                min="0"
                max="180"
                value={form.minutesBefore}
                onChange={(e) =>
                  setForm({ ...form, minutesBefore: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-16 px-2 py-1 text-center font-bold border border-slate-200 rounded-lg"
              />
              <span>phút (0 = đúng giờ)</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2 inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-indigo-600" /> Chọn tiếng chuông
            </label>
            <div className="space-y-1.5">
              {RINGTONE_OPTIONS.map((opt) => {
                const active = form.ringtone === opt.id
                return (
                  <div
                    key={opt.id}
                    onClick={() => setForm({ ...form, ringtone: opt.id as RingtoneId })}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                      <div className="text-[11px] text-slate-500">{opt.description}</div>
                    </div>
                    {opt.id !== 'silent' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          playRingtone(opt.id, form.volume, 1, false)
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-indigo-700 hover:bg-indigo-50 shrink-0 cursor-pointer"
                      >
                        <Play className="w-3 h-3" /> Thử
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Âm lượng ({Math.round(form.volume * 100)}%)
              </label>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={form.volume}
                onChange={(e) => setForm({ ...form, volume: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Số lần reo chuông
              </label>
              <div className="grid grid-cols-3 gap-1">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setForm({ ...form, repeatCount: n })}
                    className={`py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      form.repeatCount === n
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {n}×
                  </button>
                ))}
              </div>
            </div>

            <label className="col-span-2 flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.vibrate}
                onChange={(e) => setForm({ ...form, vibrate: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Rung điện thoại khi đổ chuông (Android)</span>
            </label>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-amber-950">
                  💰 Thông báo thu học phí (nổi bật)
                </div>
                <div className="text-[11px] text-amber-800">
                  Hiện banner nổi bật &amp; báo chuông khi còn học sinh chưa đóng
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    tuitionReminderEnabled: !form.tuitionReminderEnabled,
                  })
                }
                className={`w-12 h-7 rounded-full transition relative cursor-pointer shrink-0 ${
                  form.tuitionReminderEnabled ? 'bg-amber-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-1 transition-all ${
                    form.tuitionReminderEnabled ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {form.tuitionReminderEnabled && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="text-[11px] font-semibold text-amber-900 mb-1.5">
                    Chọn các ngày nhắc thu trong tháng:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 5, 7, 10, 25, 28, 29, 30, 31].map((d) => {
                      const active = form.tuitionReminderDays.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? form.tuitionReminderDays.filter((x) => x !== d)
                              : [...form.tuitionReminderDays, d].sort((a, b) => a - b)
                            setForm({ ...form, tuitionReminderDays: next })
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          Ngày {d}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-amber-950">
                  <span className="font-semibold">Giờ nhắc trong ngày:</span>
                  <select
                    value={form.tuitionReminderHour}
                    onChange={(e) =>
                      setForm({ ...form, tuitionReminderHour: Number(e.target.value) })
                    }
                    className="px-2.5 py-1 text-xs font-bold border border-amber-200 rounded-lg bg-white"
                  >
                    {Array.from({ length: 15 }, (_, i) => i + 7).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleTestNow()}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-4 h-4" /> Gửi thử thông báo &amp; chuông ngay
          </button>

          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2">
            <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" />
              Đổ chuông chuẩn ngay cả khi tắt hẳn App / khóa màn hình
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Web App tự báo &amp; đổ chuông khi đang mở. Để điện thoại báo thức 100% kể cả khi tắt
              hẳn trình duyệt, bấm xuất lịch báo thức vào <strong>Lịch iPhone / Google Calendar</strong>:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleExportIcs('month')}
                className="py-2 px-2.5 rounded-xl text-xs font-bold bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Báo thức T{currentMonth} (.ics)
              </button>
              <button
                type="button"
                onClick={() => handleExportIcs('all')}
                className="py-2 px-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Tất cả lịch (.ics)
              </button>
            </div>
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center gap-2.5 shrink-0 safe-bottom-nav">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="notification-settings-form"
            className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
          >
            Lưu cài đặt thông báo
          </button>
        </div>
      </div>
    </div>
  )
}
