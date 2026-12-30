import { Download, RotateCcw, Settings, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { DEFAULT_LOCATIONS, DEFAULT_PAYMENT_METHODS, DEFAULT_SUBJECTS } from '../data/seed'
import type { AppState, TemplateConfig } from '../types'

interface SettingsModalProps {
  isOpen: boolean
  state: AppState
  onSaveTemplate: (next: TemplateConfig) => void
  onImportState: (next: AppState) => void
  onResetSample: () => void
  onClose: () => void
}

export function SettingsModal(props: SettingsModalProps) {
  if (!props.isOpen) return null
  return <SettingsModalInner key={JSON.stringify(props.state.template)} {...props} />
}

function SettingsModalInner({
  state,
  onSaveTemplate,
  onImportState,
  onResetSample,
  onClose,
}: SettingsModalProps) {
  const [form, setForm] = useState<TemplateConfig>(state.template)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveTemplate(form)
    onClose()
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.download = `tuition-calendar-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.href = url
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppState>
        if (Array.isArray(parsed.students) && Array.isArray(parsed.sessions) && parsed.template) {
          onImportState({
            students: parsed.students,
            sessions: parsed.sessions,
            locations: Array.isArray(parsed.locations) ? parsed.locations : DEFAULT_LOCATIONS,
            subjects: Array.isArray(parsed.subjects) ? parsed.subjects : DEFAULT_SUBJECTS,
            paymentMethods: Array.isArray(parsed.paymentMethods)
              ? parsed.paymentMethods
              : DEFAULT_PAYMENT_METHODS,
            template: { ...state.template, ...parsed.template },
            notifications: parsed.notifications ?? state.notifications,
            payments: parsed.payments ?? {},
          })
          onClose()
        } else {
          window.alert('File backup không đúng định dạng.')
        }
      } catch {
        window.alert('Không thể đọc file JSON backup.')
      }
    }
    reader.readAsText(file)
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
            <Settings className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Cài đặt &amp; Sao lưu</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form id="settings-modal-form" onSubmit={handleSave} className="flex-1 p-5 overflow-y-auto space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tên cơ sở (đầu phiếu)
            </label>
            <input
              type="text"
              value={form.centerName}
              onChange={(e) => setForm({ ...form, centerName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Địa chỉ</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Zalo liên hệ &amp; nhận ảnh chuyển khoản
            </label>
            <input
              type="text"
              value={form.zaloContact}
              onChange={(e) => setForm({ ...form, zaloContact: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Hạn đóng mặc định ({'{month}'}, {'{year}'})
            </label>
            <input
              type="text"
              value={form.defaultDuePattern}
              onChange={(e) => setForm({ ...form, defaultDuePattern: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Lời cảm ơn cuối phiếu
            </label>
            <input
              type="text"
              value={form.closingText}
              onChange={(e) => setForm({ ...form, closingText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-bold text-slate-600">Sao lưu dữ liệu</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Nhập Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Khôi phục toàn bộ về dữ liệu mẫu ban đầu?')) {
                    onResetSample()
                    onClose()
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset mẫu
              </button>
            </div>
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex gap-2.5 shrink-0 safe-bottom-nav">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="submit"
            form="settings-modal-form"
            className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  )
}
