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
  locations: string[]
  filters: CalendarFilters
  onChange: (next: CalendarFilters) => void
  totalVisibleCount: number
  totalAllCount: number
}

const SESSION_TYPE_OPTIONS: { key: SessionTypeFilter; label: string; dotClass: string }[] = [
  { key: 'normal_1', label: '1 ca thường', dotClass: 'bg-slate-500' },
  { key: 'double_2', label: '2 ca gộp', dotClass: 'bg-slate-900' },
  { key: 'makeup', label: 'Học bù', dotClass: 'bg-slate-300 border border-dashed border-slate-600' },
  { key: 'absent', label: 'Nghỉ (0đ)', dotClass: 'bg-slate-100 border border-dotted border-slate-400' },
]

function toggleItem<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
}

export function FilterBar({
  students,
  locations,
  filters,
  onChange,
  totalVisibleCount,
  totalAllCount,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(true)

  const subjects = Array.from(
    new Set(students.map((s) => s.subject.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'vi'))

  const allLocations = Array.from(
    new Set([
      ...locations,
      ...students.map((s) => s.defaultLocation?.trim() ?? '').filter(Boolean),
    ]),
  )

  const activeCount = countActiveFilters(filters)

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Tìm học sinh, môn, vị trí dạy, ghi chú..."
            className="w-full pl-9 pr-8 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:bg-white transition"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, searchQuery: '' })}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              title="Xóa từ khóa"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition cursor-pointer ${
            expanded || activeCount > 0
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Bộ lọc</span>
          {activeCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 text-xs font-semibold bg-indigo-600 text-white rounded-full leading-none">
              {activeCount}
            </span>
          )}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Xóa bộ lọc
          </button>
        )}

        <div className="ml-auto text-xs text-slate-500 font-medium flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span>
            Hiển thị <strong className="text-slate-800">{totalVisibleCount}</strong> /{' '}
            {totalAllCount} buổi
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-500 mr-1">Học sinh:</span>
        <button
          type="button"
          onClick={() => onChange({ ...filters, studentIds: [] })}
          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
            filters.studentIds.length === 0
              ? 'bg-slate-800 text-white border-slate-800'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Tất cả ({students.length})
        </button>
        {students.map((st) => {
          const active = filters.studentIds.includes(st.id)
          const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
          return (
            <button
              key={st.id}
              type="button"
              onClick={() =>
                onChange({ ...filters, studentIds: toggleItem(filters.studentIds, st.id) })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer"
              style={
                active
                  ? {
                      backgroundColor: theme.normal.bg,
                      borderColor: theme.normal.border,
                      color: theme.normal.text,
                    }
                  : {
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      color: '#475569',
                    }
              }
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: theme.swatch }}
              />
              <span>{st.name}</span>
              <span className="text-[10px] opacity-70">({st.subject})</span>
            </button>
          )
        })}
      </div>

      {expanded && (
        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-slate-500 mr-1">Môn học:</span>
            {subjects.map((sub) => {
              const active = filters.subjects.includes(sub)
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() =>
                    onChange({ ...filters, subjects: toggleItem(filters.subjects, sub) })
                  }
                  className={`px-2 py-0.5 rounded-md border font-medium transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sub}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-slate-500 mr-1 inline-flex items-center gap-0.5">
              <MapPin className="w-3 h-3" /> Vị trí:
            </span>
            {allLocations.length === 0 ? (
              <span className="text-slate-400 italic">Chưa có vị trí</span>
            ) : (
              allLocations.map((loc) => {
                const active = filters.locations.includes(loc)
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, locations: toggleItem(filters.locations, loc) })
                    }
                    className={`px-2 py-0.5 rounded-md border font-medium transition cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {loc}
                  </button>
                )
              })
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-slate-500 mr-1">Hình thức &amp; Ca:</span>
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
                  className={`px-2 py-0.5 rounded-md border font-medium transition cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode === 'zoom' ? 'Zoom' : 'Trực tiếp'}
                </button>
              )
            })}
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
                  className={`px-2 py-0.5 rounded-md border font-medium transition cursor-pointer ${
                    active
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {unit === 'ca' ? 'Tính theo ca' : 'Tính theo buổi'}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-slate-500 mr-1">Trạng thái:</span>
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
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium transition cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
