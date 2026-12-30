import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Receipt,
  Settings,
  Share2,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  AppShareInstallModal,
  type BeforeInstallPromptEvent,
} from './components/AppShareInstallModal'
import { CalendarDayView } from './components/CalendarDayView'
import { CalendarMonthView } from './components/CalendarMonthView'
import { CalendarWeekView } from './components/CalendarWeekView'
import { FilterBar } from './components/FilterBar'
import { SessionModal } from './components/SessionModal'
import { SettingsModal } from './components/SettingsModal'
import { SettlementPanel } from './components/SettlementPanel'
import { StudentsPanel } from './components/StudentsPanel'
import {
  DEFAULT_LOCATIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SUBJECTS,
  DEFAULT_TEMPLATE,
  SEED_APP_STATE,
} from './data/seed'
import type {
  AppState,
  CalendarFilters,
  LessonSession,
  PaymentMethodProfile,
  Student,
  TemplateConfig,
} from './types'
import { applyAppIdentityToDocument } from './utils/pwa'
import {
  addDays,
  EMPTY_FILTERS,
  formatDateISO,
  getPaymentKey,
  getStartOfWeekMonday,
  matchesFilters,
} from './utils/tuition'

const STORAGE_KEY = 'tuition_calendar_state_v1'

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return SEED_APP_STATE
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!Array.isArray(parsed.students) || !Array.isArray(parsed.sessions) || !parsed.template) {
      return SEED_APP_STATE
    }
    return {
      students: parsed.students,
      sessions: parsed.sessions,
      locations:
        Array.isArray(parsed.locations) && parsed.locations.length > 0
          ? parsed.locations
          : DEFAULT_LOCATIONS,
      subjects:
        Array.isArray(parsed.subjects) && parsed.subjects.length > 0
          ? parsed.subjects
          : DEFAULT_SUBJECTS,
      paymentMethods: Array.isArray(parsed.paymentMethods)
        ? parsed.paymentMethods
        : DEFAULT_PAYMENT_METHODS,
      template: { ...DEFAULT_TEMPLATE, ...parsed.template },
      payments: parsed.payments ?? {},
    }
  } catch {
    return SEED_APP_STATE
  }
}

type MainTab = 'calendar' | 'settlement' | 'students'
type CalendarViewMode = 'day' | 'week' | 'month'

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const [activeTab, setActiveTab] = useState<MainTab>('calendar')
  const [calendarView, setCalendarView] = useState<CalendarViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week',
  )

  const [todayISO] = useState(() => formatDateISO(new Date()))
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date())
  const [filters, setFilters] = useState<CalendarFilters>(EMPTY_FILTERS)

  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<LessonSession | null>(null)
  const [modalInitialDate, setModalInitialDate] = useState(() => formatDateISO(new Date()))
  const [modalInitialStartMinute, setModalInitialStartMinute] = useState(17 * 60 + 30)

  const [settlementYear, setSettlementYear] = useState(() => new Date().getFullYear())
  const [settlementMonth, setSettlementMonth] = useState(() => new Date().getMonth() + 1)
  const [settlementStudentId, setSettlementStudentId] = useState(
    () => state.students[0]?.id ?? '',
  )

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone] = useState(() => {
    if (typeof window === 'undefined') return false
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return (
      window.matchMedia('(display-mode: standalone)').matches || Boolean(nav.standalone)
    )
  })

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  useEffect(() => {
    applyAppIdentityToDocument(
      state.template.appName || 'Lớp Học Số',
      state.template.appIconDataUrl,
    )
  }, [state.template.appName, state.template.appIconDataUrl])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors
    }
  }, [state])

  const studentsMap = useMemo(
    () => new Map(state.students.map((st) => [st.id, st])),
    [state.students],
  )

  const weekStart = useMemo(() => getStartOfWeekMonday(cursorDate), [cursorDate])
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart])
  const currentYear = cursorDate.getFullYear()
  const currentMonth = cursorDate.getMonth() + 1

  const filteredSessions = useMemo(
    () =>
      state.sessions.filter((s) =>
        matchesFilters(s, studentsMap.get(s.studentId), filters),
      ),
    [state.sessions, studentsMap, filters],
  )

  const handlePrevPeriod = () => {
    if (calendarView === 'day') {
      setCursorDate((d) => addDays(d, -1))
    } else if (calendarView === 'week') {
      setCursorDate((d) => addDays(d, -7))
    } else {
      setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
    }
  }

  const handleNextPeriod = () => {
    if (calendarView === 'day') {
      setCursorDate((d) => addDays(d, 1))
    } else if (calendarView === 'week') {
      setCursorDate((d) => addDays(d, 7))
    } else {
      setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
    }
  }

  const handleOpenAddSession = (dateISO: string, startMinute = 17 * 60 + 30) => {
    setEditingSession(null)
    setModalInitialDate(dateISO)
    setModalInitialStartMinute(startMinute)
    setSessionModalOpen(true)
  }

  const handleOpenEditSession = (session: LessonSession) => {
    setEditingSession(session)
    setModalInitialDate(session.date)
    setModalInitialStartMinute(session.startMinute)
    setSessionModalOpen(true)
  }

  const handleSaveSingleSession = (
    payload: Omit<LessonSession, 'id'>,
    existingId?: string,
  ) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          sessions: prev.sessions.map((s) =>
            s.id === existingId ? { ...payload, id: existingId } : s,
          ),
        }
      }
      const id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      return { ...prev, sessions: [...prev.sessions, { ...payload, id }] }
    })
  }

  const handleSaveBatchSessions = (batch: Omit<LessonSession, 'id'>[]) => {
    setState((prev) => {
      const created: LessonSession[] = batch.map((item, idx) => ({
        ...item,
        id: `s-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      }))
      return { ...prev, sessions: [...prev.sessions, ...created] }
    })
  }

  const handleDeleteSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }))
  }

  const handleAddLocation = (loc: string) => {
    const trimmed = loc.trim()
    if (!trimmed) return
    setState((prev) => {
      if (prev.locations.includes(trimmed)) return prev
      return { ...prev, locations: [...prev.locations, trimmed] }
    })
  }

  const handleRenameLocation = (oldName: string, newName: string) => {
    const trimmed = newName.trim()
    if (!trimmed || trimmed === oldName) return
    setState((prev) => ({
      ...prev,
      locations: Array.from(
        new Set(prev.locations.map((l) => (l === oldName ? trimmed : l))),
      ),
      students: prev.students.map((st) =>
        st.defaultLocation === oldName ? { ...st, defaultLocation: trimmed } : st,
      ),
      sessions: prev.sessions.map((s) =>
        s.location === oldName ? { ...s, location: trimmed } : s,
      ),
    }))
  }

  const handleRemoveLocation = (loc: string) => {
    setState((prev) => ({
      ...prev,
      locations: prev.locations.filter((x) => x !== loc),
    }))
  }

  const handleAddSubject = (sub: string) => {
    const trimmed = sub.trim()
    if (!trimmed) return
    setState((prev) => {
      if (prev.subjects.includes(trimmed)) return prev
      return { ...prev, subjects: [...prev.subjects, trimmed] }
    })
  }

  const handleRenameSubject = (oldName: string, newName: string) => {
    const trimmed = newName.trim()
    if (!trimmed || trimmed === oldName) return
    setState((prev) => ({
      ...prev,
      subjects: Array.from(
        new Set(prev.subjects.map((s) => (s === oldName ? trimmed : s))),
      ),
      students: prev.students.map((st) =>
        st.subject === oldName ? { ...st, subject: trimmed } : st,
      ),
    }))
  }

  const handleRemoveSubject = (sub: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((x) => x !== sub),
    }))
  }

  const handleSavePaymentMethod = (
    payload: Omit<PaymentMethodProfile, 'id'>,
    existingId?: string,
  ) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          paymentMethods: prev.paymentMethods.map((m) =>
            m.id === existingId ? { ...payload, id: existingId } : m,
          ),
        }
      }
      const id = `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      return {
        ...prev,
        paymentMethods: [...prev.paymentMethods, { ...payload, id }],
      }
    })
  }

  const handleDeletePaymentMethod = (id: string) => {
    setState((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.filter((m) => m.id !== id),
      template:
        prev.template.defaultPaymentMethodId === id
          ? { ...prev.template, defaultPaymentMethodId: undefined }
          : prev.template,
    }))
  }

  const handleSetDefaultPaymentMethod = (pm: PaymentMethodProfile) => {
    setState((prev) => ({
      ...prev,
      template: {
        ...prev.template,
        defaultPaymentDisplayMode: pm.type,
        defaultPaymentMethodId: pm.id,
      },
    }))
  }

  const handleQuickSaveQrProfile = (
    qrDataUrl: string,
    label: string,
  ): PaymentMethodProfile => {
    const created: PaymentMethodProfile = {
      id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      type: 'qr_image',
      qrImageDataUrl: qrDataUrl,
      qrCaption: 'Quét mã QR chuyển khoản',
    }
    setState((prev) => ({
      ...prev,
      paymentMethods: [...prev.paymentMethods, created],
      template: {
        ...prev.template,
        defaultPaymentDisplayMode: 'qr_image',
        defaultPaymentMethodId: created.id,
      },
    }))
    return created
  }

  const handleSaveStudent = (payload: Omit<Student, 'id'>, existingId?: string) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          students: prev.students.map((st) =>
            st.id === existingId ? { ...payload, id: existingId } : st,
          ),
        }
      }
      const id = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      return { ...prev, students: [...prev.students, { ...payload, id }] }
    })
  }

  const handleDeleteStudent = (studentId: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((st) => st.id !== studentId),
      sessions: prev.sessions.filter((s) => s.studentId !== studentId),
    }))
  }

  const handleTogglePaid = (
    studentId: string,
    year: number,
    month: number,
    amount: number,
  ) => {
    const key = getPaymentKey(studentId, year, month)
    setState((prev) => {
      const nextPaid = !prev.payments[key]?.paid
      return {
        ...prev,
        payments: {
          ...prev.payments,
          [key]: {
            paid: nextPaid,
            paidAt: nextPaid ? new Date().toISOString() : undefined,
            amount,
          },
        },
      }
    })
  }

  const handleOpenSettlementFor = (studentId?: string) => {
    setSettlementYear(currentYear)
    setSettlementMonth(currentMonth)
    if (studentId) {
      setSettlementStudentId(studentId)
    } else if (filters.studentIds.length === 1) {
      setSettlementStudentId(filters.studentIds[0])
    } else if (!settlementStudentId && state.students[0]) {
      setSettlementStudentId(state.students[0].id)
    }
    setActiveTab('settlement')
  }

  const handleSaveTemplate = (next: TemplateConfig) => {
    setState((prev) => ({ ...prev, template: next }))
  }

  const handleSaveAppIdentity = (appName: string, appIconDataUrl: string) => {
    setState((prev) => ({
      ...prev,
      template: { ...prev.template, appName, appIconDataUrl },
    }))
  }

  const handleInstallApp = async () => {
    if (!deferredInstallPrompt) return
    await deferredInstallPrompt.prompt()
    const choice = await deferredInstallPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setDeferredInstallPrompt(null)
    }
  }

  const periodTitle =
    calendarView === 'day'
      ? `Ngày ${cursorDate.getDate()}/${currentMonth}/${currentYear}`
      : calendarView === 'week'
        ? `${weekStart.getDate()}/${weekStart.getMonth() + 1} – ${weekEnd.getDate()}/${weekEnd.getMonth() + 1}`
        : `Tháng ${currentMonth}/${currentYear}`

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-6">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30 safe-top-header">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
            title="Chạm để đổi Icon App hoặc Chia sẻ"
          >
            <img
              src={state.template.appIconDataUrl || './favicon.svg'}
              alt={state.template.appName || 'Lớp Học Số'}
              className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-xs border border-slate-200/80 bg-white group-hover:scale-105 transition"
            />
            <h1 className="text-base font-bold text-slate-900 truncate">
              {state.template.appName || 'Lớp Học Số'}
            </h1>
          </button>

          <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              Lịch dạy
            </button>
            <button
              type="button"
              onClick={() => handleOpenSettlementFor()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'settlement'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-4 h-4" />
              Thanh toán
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              Quản lý
            </button>
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleOpenAddSession(formatDateISO(cursorDate), 17 * 60 + 30)}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm lịch
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
              title="Cài App điện thoại, Chia sẻ & Đổi Icon"
            >
              <Share2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              title="Cài đặt"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-3.5 sm:px-5 py-3.5 flex-1 space-y-3">
        {activeTab === 'calendar' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hôm nay
                </button>
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={handlePrevPeriod}
                    className="p-1.5 hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPeriod}
                    className="p-1.5 hover:bg-slate-100 text-slate-600 border-l border-slate-200 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <label className="relative inline-flex items-center cursor-pointer ml-1 px-2 py-1 rounded-lg hover:bg-slate-200/60 transition">
                  <span className="text-sm font-bold text-slate-900">{periodTitle}</span>
                  <input
                    type="date"
                    value={formatDateISO(cursorDate)}
                    onChange={(e) => {
                      if (!e.target.value) return
                      const [y, m, d] = e.target.value.split('-').map(Number)
                      setCursorDate(new Date(y, m - 1, d))
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    title="Chạm để chọn ngày bất kỳ"
                  />
                </label>
              </div>

              <div className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-xl">
                {(
                  [
                    { key: 'day', label: 'Ngày' },
                    { key: 'week', label: 'Tuần' },
                    { key: 'month', label: 'Tháng' },
                  ] as { key: CalendarViewMode; label: string }[]
                ).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setCalendarView(v.key)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      calendarView === v.key
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <FilterBar
              students={state.students}
              subjects={state.subjects}
              locations={state.locations}
              filters={filters}
              onChange={setFilters}
              totalVisibleCount={filteredSessions.length}
              totalAllCount={state.sessions.length}
            />

            {calendarView === 'day' && (
              <CalendarDayView
                selectedDate={cursorDate}
                onSelectDate={setCursorDate}
                sessions={filteredSessions}
                studentsMap={studentsMap}
                todayISO={todayISO}
                onSlotClick={handleOpenAddSession}
                onSessionClick={handleOpenEditSession}
              />
            )}

            {calendarView === 'week' && (
              <CalendarWeekView
                weekStart={weekStart}
                sessions={filteredSessions}
                studentsMap={studentsMap}
                todayISO={todayISO}
                onSlotClick={handleOpenAddSession}
                onSessionClick={handleOpenEditSession}
              />
            )}

            {calendarView === 'month' && (
              <CalendarMonthView
                year={currentYear}
                month={currentMonth}
                sessions={filteredSessions}
                studentsMap={studentsMap}
                todayISO={todayISO}
                onAddForDate={(dateISO) => handleOpenAddSession(dateISO, 17 * 60 + 30)}
                onSessionClick={handleOpenEditSession}
              />
            )}

            <button
              type="button"
              onClick={() => handleOpenAddSession(formatDateISO(cursorDate), 17 * 60 + 30)}
              className="sm:hidden fixed right-4 bottom-20 z-30 w-13 h-13 rounded-full bg-indigo-600 text-white shadow-lg flex items-center justify-center active:scale-95 transition cursor-pointer"
              title="Thêm buổi học"
            >
              <Plus className="w-6 h-6" />
            </button>
          </>
        )}

        {activeTab === 'settlement' && (
          <SettlementPanel
            students={state.students}
            sessions={state.sessions}
            paymentMethods={state.paymentMethods}
            template={state.template}
            payments={state.payments}
            selectedYear={settlementYear}
            selectedMonth={settlementMonth}
            selectedStudentId={settlementStudentId}
            onChangeYearMonth={(y, m) => {
              setSettlementYear(y)
              setSettlementMonth(m)
            }}
            onChangeStudentId={setSettlementStudentId}
            onTogglePaid={handleTogglePaid}
            onEditSession={handleOpenEditSession}
            onDeleteSession={handleDeleteSession}
            onAddSessionForMonth={(dateISO) => handleOpenAddSession(dateISO, 17 * 60 + 30)}
            onQuickSaveQrProfile={handleQuickSaveQrProfile}
          />
        )}

        {activeTab === 'students' && (
          <StudentsPanel
            students={state.students}
            sessions={state.sessions}
            locations={state.locations}
            subjects={state.subjects}
            paymentMethods={state.paymentMethods}
            template={state.template}
            payments={state.payments}
            year={settlementYear}
            month={settlementMonth}
            onChangeYearMonth={(y, m) => {
              setSettlementYear(y)
              setSettlementMonth(m)
            }}
            onSaveStudent={handleSaveStudent}
            onDeleteStudent={handleDeleteStudent}
            onAddLocation={handleAddLocation}
            onRenameLocation={handleRenameLocation}
            onRemoveLocation={handleRemoveLocation}
            onAddSubject={handleAddSubject}
            onRenameSubject={handleRenameSubject}
            onRemoveSubject={handleRemoveSubject}
            onSavePaymentMethod={handleSavePaymentMethod}
            onDeletePaymentMethod={handleDeletePaymentMethod}
            onSetDefaultPaymentMethod={handleSetDefaultPaymentMethod}
            onTogglePaid={handleTogglePaid}
            onOpenSettlement={(stId) => handleOpenSettlementFor(stId)}
          />
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-3 px-2 pt-1.5 safe-bottom-nav">
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'calendar' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <CalendarDays className="w-5 h-5" />
          <span>Lịch</span>
        </button>
        <button
          type="button"
          onClick={() => handleOpenSettlementFor()}
          className={`flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'settlement' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <Receipt className="w-5 h-5" />
          <span>Thanh toán</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'students' ? 'text-indigo-600' : 'text-slate-500'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>Quản lý</span>
        </button>
      </nav>

      <SessionModal
        isOpen={sessionModalOpen}
        editingSession={editingSession}
        initialDate={modalInitialDate}
        initialStartMinute={modalInitialStartMinute}
        students={state.students}
        locations={state.locations}
        onAddLocation={handleAddLocation}
        onSaveSingle={handleSaveSingleSession}
        onSaveBatch={handleSaveBatchSessions}
        onDelete={handleDeleteSession}
        onClose={() => setSessionModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        state={state}
        onSaveTemplate={handleSaveTemplate}
        onImportState={setState}
        onResetSample={() => setState(SEED_APP_STATE)}
        onClose={() => setSettingsOpen(false)}
      />

      <AppShareInstallModal
        isOpen={shareOpen}
        appName={state.template.appName || 'Lớp Học Số'}
        appIconDataUrl={state.template.appIconDataUrl || ''}
        deferredPrompt={deferredInstallPrompt}
        isStandalone={isStandalone}
        onInstallApp={handleInstallApp}
        onSaveAppIdentity={handleSaveAppIdentity}
        onClose={() => setShareOpen(false)}
      />
    </div>
  )
}

export default App
