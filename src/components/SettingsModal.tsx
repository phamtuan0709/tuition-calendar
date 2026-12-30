import { Download, RotateCcw, Settings, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { AppState, TemplateConfig } from '../types'

interface SettingsModalProps {
  isOpen: boolean
  state: AppState
  onSaveTemplate: (next: TemplateConfig) => void
  onImportState: (next: AppState) => void
  onResetSample: () => void
  onClose: () => void
}

export function SettingsModal({
  isOpen,
  state,
  onSaveTemplate,
  onImportState,
  onResetSample,
  onClose,
}: SettingsModalProps) {
  const [form, setForm] = useState<TemplateConfig>(state.template)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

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
        const parsed = JSON.parse(String(reader.result)) as AppState
        if (Array.isArray(parsed.students) && Array.isArray(parsed.sessions) && parsed.template) {
          onImportState({
            ...parsed,
            locations: Array.isArray(parsed.locations) ? parsed.locations : state.locations,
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Cài đặt mẫu phiếu &amp; Sao lưu dữ liệu
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tên cơ sở (dòng đầu)
            </label>
            <input
              type="text"
              value={form.centerName}
              onChange={(e) => setForm({ ...form, centerName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Thông tin Zalo nhận ảnh chuyển khoản
            </label>
            <input
              type="text"
              value={form.zaloContact}
              onChange={(e) => setForm({ ...form, zaloContact: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mẫu hạn hoàn thành mặc định (dùng {'{month}'}, {'{year}'})
            </label>
            <input
              type="text"
              value={form.defaultDuePattern}
              onChange={(e) => setForm({ ...form, defaultDuePattern: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lời cảm ơn cuối phiếu
            </label>
            <input
              type="text"
              value={form.closingText}
              onChange={(e) => setForm({ ...form, closingText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-700">Sao lưu &amp; Khôi phục (JSON)</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Backup JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Nhập Backup JSON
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
                  if (window.confirm('Khôi phục toàn bộ về dữ liệu mẫu tháng 12/2026 ban đầu?')) {
                    onResetSample()
                    onClose()
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset dữ liệu mẫu
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
            >
              Lưu cài đặt
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
