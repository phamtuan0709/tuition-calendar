import { Filter, MapPin, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import type {
  BillingUnit,
  CalendarFilters,
  DeliveryMode,
  SessionTypeFilter,
  Student,
} from '../types'
import { COLOR_THEMES } from '../utils/colors'
import { countActiveFilters, EMPTY_FILTERS } from '../utils/tuition'

interface FilterBarProps {
  students: Student[]
  subjects: string[]
  locations: string[]
  filters: CalendarFilters
  onChange: (next: CalendarFilters) => void
  totalVisibleCount: number
  totalAllCount: number
}

const SESSION_TYPE_OPTIONS: { key: SessionTypeFilter; label: string }[] = [
  { key: 'normal_1', label: '1 ca thường' },
  { key: 'double_2', label: '2 ca gộp' },
  { key: 'makeup', label: 'Học bù' },
  { key: 'absent', label: 'Nghỉ (0đ)' },
]

function toggleItem<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
}

export function FilterBar({
  students,
  subjects,
  locations,
  filters,
  onChange,
  totalVisibleCount,
  totalAllCount,
}: FilterBarProps) {
  const [sheetOpen, setSheetOpen] = useState(false)

  const allSubjects = Array.from(
    new Set([...subjects, ...students.map((s) => s.subject.trim()).filter(Boolean)]),
  ).sort((a, b) => a.localeCompare(b, 'vi'))

  const allLocations = Array.from(
    new Set([
      ...locations,
      ...students.map((s) => s.defaultLocation?.trim() ?? '').filter(Boolean),
    ]),
  )

  const activeCount = countActiveFilters(filters)
  const nonSearchActiveCount =
    activeCount - (filters.searchQuery.trim().length > 0 ? 1 : 0)

  const activeTags: { key: string; label: string; onRemove: () => void }[] = []
  for (const id of filters.studentIds) {
    const st = students.find((s) => s.id === id)
    if (st) {
      activeTags.push({
        key: `st-${id}`,
        label: st.name,
        onRemove: () =>
          onChange({ ...filters, studentIds: filters.studentIds.filter((x) => x !== id) }),
      })
    }
  }
  for (const sub of filters.subjects) {
    activeTags.push({
      key: `sub-${sub}`,
      label: `Môn: ${sub}`,
      onRemove: () =>
        onChange({ ...filters, subjects: filters.subjects.filter((x) => x !== sub) }),
    })
  }
  for (const loc of filters.locations) {
    activeTags.push({
      key: `loc-${loc}`,
      label: loc,
      onRemove: () =>
        onChange({ ...filters, locations: filters.locations.filter((x) => x !== loc) }),
    })
  }
  for (const m of filters.deliveryModes) {
    activeTags.push({
      key: `mode-${m}`,
      label: m === 'zoom' ? 'Zoom' : 'Trực tiếp',
      onRemove: () =>
        onChange({
          ...filters,
          deliveryModes: filters.deliveryModes.filter((x) => x !== m),
        }),
    })
  }
  for (const u of filters.billingUnits) {
    activeTags.push({
      key: `unit-${u}`,
      label: u === 'ca' ? 'Theo ca' : 'Theo buổi',
      onRemove: () =>
        onChange({ ...filters, billingUnits: filters.billingUnits.filter((x) => x !== u) }),
    })
  }
  for (const t of filters.sessionTypes) {
    const label = SESSION_TYPE_OPTIONS.find((o) => o.key === t)?.label ?? t
    activeTags.push({
      key: `type-${t}`,
      label,
      onRemove: () =>
        onChange({ ...filters, sessionTypes: filters.sessionTypes.filter((x) => x !== t) }),
    })
  }

  return (
    <>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
              placeholder="Tìm học sinh, môn, vị trí..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition"
            />
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, searchQuery: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer shrink-0 ${
              nonSearchActiveCount > 0
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Lọc</span>
            {nonSearchActiveCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-bold bg-white/25 text-white rounded-full leading-none">
                {nonSearchActiveCount}
              </span>
            )}
          </button>
        </div>

        {activeTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeTags.map((tag) => (
              <span
                key={tag.key}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
              >
                <span>{tag.label}</span>
                <button
                  type="button"
                  onClick={tag.onRemove}
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => onChange(EMPTY_FILTERS)}
              className="text-xs font-semibold text-rose-600 hover:underline px-1.5 py-1 cursor-pointer"
            >
              Xóa tất cả
            </button>
            <span className="ml-auto text-xs text-slate-400">
              {totalVisibleCount}/{totalAllCount} buổi
            </span>
          </div>
        )}
      </div>

      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center animate-backdrop-in"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Bộ lọc lịch dạy</h3>
                <span className="text-xs text-slate-400">
                  ({totalVisibleCount}/{totalAllCount} buổi)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                  Học sinh
                </div>
                <div className="flex flex-wrap gap-2">
                  {students.map((st) => {
                    const active = filters.studentIds.includes(st.id)
                    const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...filters,
                            studentIds: toggleItem(filters.studentIds, st.id),
                          })
                        }
                        style={
                          active
                            ? {
                                backgroundColor: theme.normal.bg,
                                borderColor: theme.normal.border,
                                color: theme.normal.text,
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium border transition cursor-pointer ${
                          active
                            ? 'ring-2 ring-offset-1 ring-slate-200'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: theme.swatch }}
                        />
                        {st.name}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                  Môn học
                </div>
                <div className="flex flex-wrap gap-2">
                  {allSubjects.map((sub) => {
                    const active = filters.subjects.includes(sub)
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() =>
                          onChange({ ...filters, subjects: toggleItem(filters.subjects, sub) })
                        }
                        className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sub}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Vị trí dạy
                </div>
                <div className="flex flex-wrap gap-2">
                  {allLocations.map((loc) => {
                    const active = filters.locations.includes(loc)
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...filters,
                            locations: toggleItem(filters.locations, loc),
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {loc}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                    Hình thức
                  </div>
                  <div className="flex gap-2">
                    {(['offline', 'zoom'] as DeliveryMode[]).map((mode) => {
                      const active = filters.deliveryModes.includes(mode)
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              deliveryModes: toggleItem(filters.deliveryModes, mode),
                            })
                          }
                          className={`flex-1 py-2 rounded-xl text-sm font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {mode === 'zoom' ? 'Zoom' : 'Trực tiếp'}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                    Cách tính phí
                  </div>
                  <div className="flex gap-2">
                    {(['buoi', 'ca'] as BillingUnit[]).map((unit) => {
                      const active = filters.billingUnits.includes(unit)
                      return (
                        <button
                          key={unit}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              billingUnits: toggleItem(filters.billingUnits, unit),
                            })
                          }
                          className={`flex-1 py-2 rounded-xl text-sm font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {unit === 'ca' ? 'Theo ca' : 'Theo buổi'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                  Trạng thái buổi học
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SESSION_TYPE_OPTIONS.map((opt) => {
                    const active = filters.sessionTypes.includes(opt.key)
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...filters,
                            sessionTypes: toggleItem(filters.sessionTypes, opt.key),
                          })
                        }
                        className={`py-2 px-3 rounded-xl text-sm font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onChange(EMPTY_FILTERS)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Đặt lại
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
              >
                Xem {totalVisibleCount} buổi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
