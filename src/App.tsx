import {
  ArrowRight,
  Bell,
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AppShareInstallModal,
  type BeforeInstallPromptEvent,
} from './components/AppShareInstallModal'
import { CalendarDayView } from './components/CalendarDayView'
import { CalendarMonthView } from './components/CalendarMonthView'
import { CalendarWeekView } from './components/CalendarWeekView'
import { CloudSyncModal } from './components/CloudSyncModal'
import { FilterBar } from './components/FilterBar'
import { NotificationModal } from './components/NotificationModal'
import { SessionModal } from './components/SessionModal'
import { SettingsModal } from './components/SettingsModal'
import { SettlementPanel } from './components/SettlementPanel'
import { StudentsPanel } from './components/StudentsPanel'
import {
  DEFAULT_LOCATIONS,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SUBJECTS,
  DEFAULT_TEMPLATE,
  SEED_APP_STATE,
} from './data/seed'
import type {
  AppState,
  CalendarFilters,
  LessonSession,
  NotificationSettings,
  PaymentMethodProfile,
  Student,
  TemplateConfig,
} from './types'
import {
  clearCloudConfig,
  connectGitHubGist,
  getLocalUpdatedAt,
  loadCloudConfig,
  parsePairingHashFromUrl,
  pullFromCloudGist,
  pushToCloudGist,
  saveCloudConfig,
  setLocalUpdatedAt,
  type CloudSyncConfig,
  type PairingMode,
  type SyncStatus,
} from './utils/cloudSync'
import {
  dispatchSystemNotification,
  getEffectiveReminderMinutes,
  getSessionStartDate,
  playRingtone,
} from './utils/notifications'
import { applyAppIdentityToDocument } from './utils/pwa'
import {
  addDays,
  EMPTY_FILTERS,
  formatCurrency,
  formatDateISO,
  formatMinutes,
  getPaymentKey,
  getStartOfWeekMonday,
  matchesFilters,
  summarizeStudentMonth,
} from './utils/tuition'

const STORAGE_KEY = 'tuition_calendar_state_v1'
const DEC31_MIGRATION_KEY = 'tuition_calendar_dec31_seed_v1'

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(DEC31_MIGRATION_KEY, '1')
      return SEED_APP_STATE
    }
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!Array.isArray(parsed.students) || !Array.isArray(parsed.sessions) || !parsed.template) {
      return SEED_APP_STATE
    }
    let sessions = parsed.sessions
    if (!localStorage.getItem(DEC31_MIGRATION_KEY)) {
      const hasPhucSeed = sessions.some((s) => s.id === 's-phuc-26')
      const hasPhuc31 = sessions.some(
        (s) => s.id === 's-phuc-31' || (s.studentId === 'st-phuc' && s.date === '2026-12-31'),
      )
      if (hasPhucSeed && !hasPhuc31) {
        sessions = [
          ...sessions,
          {
            id: 's-phuc-31',
            studentId: 'st-phuc',
            date: '2026-12-31',
            startMinute: 17 * 60,
            durationMinutes: 180,
            units: 2,
            status: 'normal',
            location: 'Cơ sở Hồ Đắc Di',
            note: 'Học gộp 2 ca',
          },
        ]
      }
      localStorage.setItem(DEC31_MIGRATION_KEY, '1')
    }
    return {
      students: parsed.students,
      sessions,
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
      notifications: { ...DEFAULT_NOTIFICATIONS, ...(parsed.notifications ?? {}) },
      payments: parsed.payments ?? {},
    }
  } catch {
    return SEED_APP_STATE
  }
}

type MainTab = 'calendar' | 'settlement' | 'students'
type CalendarViewMode = 'day' | 'week' | 'month'

const TAB_ORDER: Record<MainTab, number> = {
  calendar: 0,
  settlement: 1,
  students: 2,
}

interface ActiveAlarmBanner {
  id: string
  kind: 'class' | 'tuition'
  title: string
  subtitle: string
  sessionId?: string
}

interface ToastState {
  message: string
  undoAction?: () => void
}

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const [activeTab, setActiveTab] = useState<MainTab>('calendar')
  const [pageDirection, setPageDirection] = useState<'forward' | 'backward' | 'none'>('none')
  const [calendarView, setCalendarView] = useState<CalendarViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week',
  )

  const switchMainTab = (next: MainTab) => {
    if (next === activeTab) return
    setPageDirection(TAB_ORDER[next] > TAB_ORDER[activeTab] ? 'forward' : 'backward')
    setActiveTab(next)
  }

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
  const [notifOpen, setNotifOpen] = useState(false)
  const [cloudOpen, setCloudOpen] = useState(false)

  const [cloudConfig, setCloudConfig] = useState<CloudSyncConfig | null>(() => loadCloudConfig())
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadCloudConfig() ? 'idle' : 'disconnected',
  )
  const [syncError, setSyncError] = useState<string | null>(null)
  const skipNextAutoPushRef = useRef(true)
  const pushDebounceRef = useRef<number | null>(null)
  const stateRef = useRef(state)
  const cloudConfigRef = useRef(cloudConfig)
  const lastSyncedJsonRef = useRef<string>(JSON.stringify(state))
  const lastEtagRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    cloudConfigRef.current = cloudConfig
  }, [cloudConfig])

  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmBanner | null>(null)
  const [tuitionBannerDismissed, setTuitionBannerDismissed] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const firedAlertKeysRef = useRef<Set<string>>(new Set())
  const snoozeMapRef = useRef<Map<string, number>>(new Map())

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone] = useState(() => {
    if (typeof window === 'undefined') return false
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return (
      window.matchMedia('(display-mode: standalone)').matches || Boolean(nav.standalone)
    )
  })

  const showToast = useCallback((message: string, undoAction?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToast({ message, undoAction })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, undoAction ? 5500 : 2500)
  }, [])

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
    const serialized = JSON.stringify(state)
    try {
      localStorage.setItem(STORAGE_KEY, serialized)
    } catch {
      // Ignore storage quota errors
    }

    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false
      lastSyncedJsonRef.current = serialized
      return
    }

    if (serialized === lastSyncedJsonRef.current) {
      return
    }

    const nowIso = new Date().toISOString()
    setLocalUpdatedAt(nowIso)

    const cfg = cloudConfigRef.current
    if (!cfg || !cfg.autoSync) return
    if (pushDebounceRef.current) window.clearTimeout(pushDebounceRef.current)
    pushDebounceRef.current = window.setTimeout(() => {
      const latestCfg = cloudConfigRef.current
      if (!latestCfg || !latestCfg.autoSync) return
      const payloadJson = JSON.stringify(stateRef.current)
      if (payloadJson === lastSyncedJsonRef.current) return

      setSyncStatus('syncing')
      setSyncError(null)
      pushToCloudGist(latestCfg.token, latestCfg.gistId, stateRef.current, nowIso)
        .then((etag) => {
          lastSyncedJsonRef.current = payloadJson
          if (etag) lastEtagRef.current = etag
          const updated: CloudSyncConfig = { ...latestCfg, lastSyncedAt: nowIso }
          saveCloudConfig(updated)
          setCloudConfig(updated)
          setSyncStatus('synced')
        })
        .catch((err) => {
          setSyncStatus('error')
          setSyncError(err instanceof Error ? err.message : 'Lỗi đồng bộ Cloud')
        })
    }, 2500)
  }, [state])

  const pullLatestIfNewer = useCallback(
    async (cfg: CloudSyncConfig, force = false) => {
      setSyncStatus('syncing')
      setSyncError(null)
      try {
        const result = await pullFromCloudGist(
          cfg.token,
          cfg.gistId,
          force ? undefined : lastEtagRef.current,
        )
        const nowIso = new Date().toISOString()
        const latestCfg = cloudConfigRef.current ?? cfg
        const updatedCfg: CloudSyncConfig = { ...latestCfg, lastSyncedAt: nowIso }
        saveCloudConfig(updatedCfg)
        setCloudConfig(updatedCfg)

        if (!result.notModified) {
          if (result.etag) lastEtagRef.current = result.etag
          const envelope = result.envelope
          if (envelope) {
            const localUpdated = getLocalUpdatedAt()
            if (force || !localUpdated || envelope.updatedAt > localUpdated) {
              const remoteJson = JSON.stringify(envelope.state)
              lastSyncedJsonRef.current = remoteJson
              skipNextAutoPushRef.current = true
              setLocalUpdatedAt(envelope.updatedAt)
              setState(envelope.state)
              showToast('Đã đồng bộ dữ liệu mới nhất từ Cloud')
            }
          }
        }
        setSyncStatus('synced')
      } catch (err) {
        setSyncStatus('error')
        setSyncError(err instanceof Error ? err.message : 'Không thể tải từ Cloud')
      }
    },
    [showToast],
  )

  useEffect(() => {
    const paired = parsePairingHashFromUrl()
    if (paired) {
      connectGitHubGist(paired.token, stateRef.current, paired.gistId)
        .then(async ({ config: connected, remoteEnvelope }) => {
          if (paired.mode === 'push') {
            const nowIso = new Date().toISOString()
            const etag = await pushToCloudGist(
              connected.token,
              connected.gistId,
              stateRef.current,
              nowIso,
            )
            lastSyncedJsonRef.current = JSON.stringify(stateRef.current)
            if (etag) lastEtagRef.current = etag
            const finalCfg: CloudSyncConfig = { ...connected, lastSyncedAt: nowIso }
            saveCloudConfig(finalCfg)
            setCloudConfig(finalCfg)
            setLocalUpdatedAt(nowIso)
            setSyncStatus('synced')
            showToast('Đã kết nối & đẩy toàn bộ lịch trên máy này lên Cloud!')
          } else {
            saveCloudConfig(connected)
            setCloudConfig(connected)
            if (remoteEnvelope) {
              lastSyncedJsonRef.current = JSON.stringify(remoteEnvelope.state)
              skipNextAutoPushRef.current = true
              setLocalUpdatedAt(remoteEnvelope.updatedAt)
              setState(remoteEnvelope.state)
            }
            setSyncStatus('synced')
            showToast(`Đã ghép nối Cloud @${connected.username || 'github'} & tải lịch mới nhất!`)
          }
        })
        .catch((err) => {
          setSyncStatus('error')
          setSyncError(err instanceof Error ? err.message : 'Ghép nối thất bại')
        })
      return
    }

    const existing = loadCloudConfig()
    if (existing && existing.autoSync) {
      const timer = window.setTimeout(() => {
        void pullLatestIfNewer(existing, false)
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [pullLatestIfNewer, showToast])

  const cloudToken = cloudConfig?.token
  const cloudGistId = cloudConfig?.gistId
  const cloudAutoSync = cloudConfig?.autoSync ?? false

  useEffect(() => {
    if (!cloudToken || !cloudGistId || !cloudAutoSync) return
    const pullIfVisible = () => {
      const cfg = cloudConfigRef.current
      if (cfg && document.visibilityState === 'visible') {
        void pullLatestIfNewer(cfg, false)
      }
    }
    const onFocus = () => {
      const cfg = cloudConfigRef.current
      if (cfg) void pullLatestIfNewer(cfg, false)
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', pullIfVisible)
    const pollId = window.setInterval(pullIfVisible, 60_000)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', pullIfVisible)
      window.clearInterval(pollId)
    }
  }, [cloudToken, cloudGistId, cloudAutoSync, pullLatestIfNewer])

  const handleConnectCloud = async (
    token: string,
    manualGistId?: string,
    initialDirection: PairingMode = 'pull',
  ) => {
    const { config: connected, remoteEnvelope, createdNew } = await connectGitHubGist(
      token,
      stateRef.current,
      manualGistId,
    )
    setSyncError(null)
    lastEtagRef.current = undefined
    if (!createdNew && initialDirection === 'push') {
      const nowIso = new Date().toISOString()
      const etag = await pushToCloudGist(
        connected.token,
        connected.gistId,
        stateRef.current,
        nowIso,
      )
      lastSyncedJsonRef.current = JSON.stringify(stateRef.current)
      if (etag) lastEtagRef.current = etag
      const finalCfg: CloudSyncConfig = { ...connected, lastSyncedAt: nowIso }
      saveCloudConfig(finalCfg)
      setCloudConfig(finalCfg)
      setLocalUpdatedAt(nowIso)
      showToast('Đã kết nối & đẩy toàn bộ lịch trên máy này lên Cloud!')
    } else if (!createdNew && remoteEnvelope) {
      saveCloudConfig(connected)
      setCloudConfig(connected)
      lastSyncedJsonRef.current = JSON.stringify(remoteEnvelope.state)
      skipNextAutoPushRef.current = true
      setLocalUpdatedAt(remoteEnvelope.updatedAt)
      setState(remoteEnvelope.state)
      showToast(`Đã kết nối @${connected.username} & tải dữ liệu từ Cloud!`)
    } else {
      saveCloudConfig(connected)
      setCloudConfig(connected)
      lastSyncedJsonRef.current = JSON.stringify(stateRef.current)
      setLocalUpdatedAt(connected.lastSyncedAt || new Date().toISOString())
      showToast(`Đã tạo Private Cloud DB trên @${connected.username}!`)
    }
    setSyncStatus('synced')
  }

  const handlePullCloudNow = async () => {
    if (!cloudConfig) return
    await pullLatestIfNewer(cloudConfig, true)
  }

  const handlePushCloudNow = async () => {
    if (!cloudConfig) return
    setSyncStatus('syncing')
    setSyncError(null)
    try {
      const nowIso = new Date().toISOString()
      const payloadJson = JSON.stringify(stateRef.current)
      const etag = await pushToCloudGist(
        cloudConfig.token,
        cloudConfig.gistId,
        stateRef.current,
        nowIso,
      )
      lastSyncedJsonRef.current = payloadJson
      if (etag) lastEtagRef.current = etag
      setLocalUpdatedAt(nowIso)
      const updatedCfg: CloudSyncConfig = { ...cloudConfig, lastSyncedAt: nowIso }
      saveCloudConfig(updatedCfg)
      setCloudConfig(updatedCfg)
      setSyncStatus('synced')
      showToast('Đã đẩy dữ liệu mới nhất lên Cloud!')
    } catch (err) {
      setSyncStatus('error')
      setSyncError(err instanceof Error ? err.message : 'Đẩy lên Cloud thất bại')
    }
  }

  const handleToggleAutoSync = (enabled: boolean) => {
    if (!cloudConfig) return
    const updated = { ...cloudConfig, autoSync: enabled }
    saveCloudConfig(updated)
    setCloudConfig(updated)
  }

  const handleDisconnectCloud = () => {
    if (pushDebounceRef.current) window.clearTimeout(pushDebounceRef.current)
    clearCloudConfig()
    setCloudConfig(null)
    setSyncStatus('disconnected')
    setSyncError(null)
    showToast('Đã ngắt kết nối Cloud trên máy này')
  }

  const studentsMap = useMemo(
    () => new Map(state.students.map((st) => [st.id, st])),
    [state.students],
  )

  const [todayYear, todayMonth, todayDayOfMonth] = useMemo(
    () => todayISO.split('-').map(Number),
    [todayISO],
  )

  const unpaidCurrentMonth = useMemo(() => {
    const items = state.students
      .map((st) => {
        const sum = summarizeStudentMonth(st, state.sessions, todayYear, todayMonth)
        const paid = Boolean(
          state.payments[getPaymentKey(st.id, todayYear, todayMonth)]?.paid,
        )
        return { student: st, amount: sum.totalAmount, units: sum.totalUnits, paid }
      })
      .filter((x) => !x.paid && x.amount > 0)
    const totalPending = items.reduce((acc, x) => acc + x.amount, 0)
    return { items, totalPending }
  }, [state.students, state.sessions, state.payments, todayYear, todayMonth])

  const shouldShowTuitionHighlight =
    state.notifications.tuitionReminderEnabled &&
    !tuitionBannerDismissed &&
    state.notifications.tuitionReminderDays.includes(todayDayOfMonth) &&
    unpaidCurrentMonth.items.length > 0

  useEffect(() => {
    const checkReminders = () => {
      const now = new Date()
      const nowMs = now.getTime()
      const todayKey = formatDateISO(now)
      const cfg = state.notifications

      if (cfg.enabled) {
        for (const s of state.sessions) {
          if (s.date !== todayKey) continue
          const remindMin = getEffectiveReminderMinutes(s, cfg)
          if (remindMin === null) continue

          const st = studentsMap.get(s.studentId)
          if (!st) continue

          const startMs = getSessionStartDate(s).getTime()
          const snoozedUntil = snoozeMapRef.current.get(s.id)
          const triggerMs = snoozedUntil ?? startMs - remindMin * 60_000
          const fireKey = snoozedUntil
            ? `${s.id}_snooze_${snoozedUntil}`
            : `${s.id}_${s.date}_${s.startMinute}_${remindMin}`

          if (
            !firedAlertKeysRef.current.has(fireKey) &&
            nowMs >= triggerMs &&
            nowMs <= triggerMs + 90_000
          ) {
            firedAlertKeysRef.current.add(fireKey)
            if (snoozedUntil) snoozeMapRef.current.delete(s.id)

            const loc = s.location || st.defaultLocation || ''
            const timeLabel = `${formatMinutes(s.startMinute)}–${formatMinutes(s.startMinute + s.durationMinutes)}`
            const title =
              remindMin === 0
                ? `⏰ Đến giờ dạy: ${st.name}`
                : `⏰ Sắp vào ca (${remindMin}p): ${st.name}`
            const subtitle = `${timeLabel} • ${st.subject}${s.units >= 2 ? ` (${s.units} ca)` : ''}${loc ? ` • ${loc}` : ''}`

            playRingtone(cfg.ringtone, cfg.volume, cfg.repeatCount, cfg.vibrate)
            void dispatchSystemNotification(title, subtitle, fireKey, state.template.appIconDataUrl)
            setActiveAlarm({ id: fireKey, kind: 'class', title, subtitle, sessionId: s.id })
          }
        }
      }

      if (
        cfg.tuitionReminderEnabled &&
        cfg.tuitionReminderDays.includes(now.getDate()) &&
        unpaidCurrentMonth.items.length > 0
      ) {
        const tuitionKey = `tuition_${todayKey}_${cfg.tuitionReminderHour}`
        const target = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          cfg.tuitionReminderHour,
          0,
          0,
        ).getTime()
        if (
          !firedAlertKeysRef.current.has(tuitionKey) &&
          nowMs >= target &&
          nowMs <= target + 90_000
        ) {
          firedAlertKeysRef.current.add(tuitionKey)
          const names = unpaidCurrentMonth.items.map((x) => x.student.name).join(', ')
          const title = `💰 Nhắc thu học phí tháng ${now.getMonth() + 1}!`
          const subtitle = `Còn ${unpaidCurrentMonth.items.length} HS chưa thu (${names}) • Tổng ${formatCurrency(unpaidCurrentMonth.totalPending)}đ`
          playRingtone(cfg.ringtone, cfg.volume, cfg.repeatCount, cfg.vibrate)
          void dispatchSystemNotification(
            title,
            subtitle,
            tuitionKey,
            state.template.appIconDataUrl,
          )
          setActiveAlarm({ id: tuitionKey, kind: 'tuition', title, subtitle })
        }
      }
    }

    checkReminders()
    const timer = window.setInterval(checkReminders, 15_000)
    return () => window.clearInterval(timer)
  }, [state.sessions, state.notifications, state.template.appIconDataUrl, studentsMap, unpaidCurrentMonth])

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
    const stName = studentsMap.get(payload.studentId)?.name ?? 'học sinh'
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
    showToast(existingId ? `Đã cập nhật lịch của ${stName}` : `Đã thêm lịch cho ${stName}`)
  }

  const handleSaveBatchSessions = (batch: Omit<LessonSession, 'id'>[]) => {
    const created: LessonSession[] = batch.map((item, idx) => ({
      ...item,
      id: `s-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    }))
    const createdIds = new Set(created.map((c) => c.id))
    setState((prev) => ({
      ...prev,
      sessions: [...prev.sessions, ...created],
    }))
    showToast(`Đã tạo ${created.length} buổi học`, () => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => !createdIds.has(s.id)),
      }))
    })
  }

  const handleDeleteSession = (sessionId: string) => {
    const removed = state.sessions.find((s) => s.id === sessionId)
    if (!removed) return
    const stName = studentsMap.get(removed.studentId)?.name ?? 'buổi học'
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }))
    showToast(`Đã xóa buổi của ${stName}`, () => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.some((s) => s.id === removed.id)
          ? prev.sessions
          : [...prev.sessions, removed],
      }))
    })
  }

  const handleQuickUpdateSessionTime = (
    sessionId: string,
    startMinute: number,
    durationMinutes: number,
    units: number,
  ) => {
    const original = state.sessions.find((s) => s.id === sessionId)
    if (!original) return
    const stName = studentsMap.get(original.studentId)?.name ?? 'học sinh'
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId ? { ...s, startMinute, durationMinutes, units } : s,
      ),
    }))
    showToast(
      `Đã đổi giờ ${stName}: ${formatMinutes(startMinute)}–${formatMinutes(startMinute + durationMinutes)}`,
      () => {
        setState((prev) => ({
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? original : s)),
        }))
      },
    )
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
    showToast(`Đã đổi vị trí thành "${trimmed}"`)
  }

  const handleRemoveLocation = (loc: string) => {
    setState((prev) => ({
      ...prev,
      locations: prev.locations.filter((x) => x !== loc),
    }))
    showToast(`Đã xóa vị trí "${loc}"`, () => handleAddLocation(loc))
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
    showToast(`Đã đổi môn thành "${trimmed}"`)
  }

  const handleRemoveSubject = (sub: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((x) => x !== sub),
    }))
    showToast(`Đã xóa môn "${sub}"`, () => handleAddSubject(sub))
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
    showToast(existingId ? 'Đã cập nhật QR/STK' : 'Đã thêm QR/STK')
  }

  const handleDeletePaymentMethod = (id: string) => {
    const removed = state.paymentMethods.find((m) => m.id === id)
    if (!removed) return
    setState((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.filter((m) => m.id !== id),
      template:
        prev.template.defaultPaymentMethodId === id
          ? { ...prev.template, defaultPaymentMethodId: undefined }
          : prev.template,
    }))
    showToast(`Đã xóa "${removed.label}"`, () => {
      setState((prev) => ({
        ...prev,
        paymentMethods: [...prev.paymentMethods, removed],
      }))
    })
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
    showToast(`Đã đặt "${pm.label}" làm mặc định`)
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
    showToast(existingId ? `Đã sửa học sinh ${payload.name}` : `Đã thêm học sinh ${payload.name}`)
  }

  const handleDeleteStudent = (studentId: string) => {
    const removedSt = state.students.find((s) => s.id === studentId)
    if (!removedSt) return
    const removedSessions = state.sessions.filter((s) => s.studentId === studentId)
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((st) => st.id !== studentId),
      sessions: prev.sessions.filter((s) => s.studentId !== studentId),
    }))
    showToast(`Đã xóa ${removedSt.name}`, () => {
      setState((prev) => ({
        ...prev,
        students: [...prev.students, removedSt],
        sessions: [...prev.sessions, ...removedSessions],
      }))
    })
  }

  const handleTogglePaid = (
    studentId: string,
    year: number,
    month: number,
    amount: number,
  ) => {
    const key = getPaymentKey(studentId, year, month)
    const nextPaid = !state.payments[key]?.paid
    setState((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [key]: {
          paid: nextPaid,
          paidAt: nextPaid ? new Date().toISOString() : undefined,
          amount,
        },
      },
    }))
    const stName = studentsMap.get(studentId)?.name ?? ''
    showToast(nextPaid ? `Đã đánh dấu ${stName} đã đóng học phí` : `Chuyển ${stName} về chưa thu`)
  }

  const handleOpenSettlementFor = (studentId?: string, year?: number, month?: number) => {
    setSettlementYear(year ?? currentYear)
    setSettlementMonth(month ?? currentMonth)
    if (studentId) {
      setSettlementStudentId(studentId)
    } else if (filters.studentIds.length === 1) {
      setSettlementStudentId(filters.studentIds[0])
    } else if (!settlementStudentId && state.students[0]) {
      setSettlementStudentId(state.students[0].id)
    }
    switchMainTab('settlement')
  }

  const handleSaveTemplate = (next: TemplateConfig) => {
    setState((prev) => ({ ...prev, template: next }))
    showToast('Đã lưu cài đặt mẫu phiếu')
  }

  const handleSaveNotifications = (next: NotificationSettings) => {
    setState((prev) => ({ ...prev, notifications: next }))
    showToast('Đã lưu cài đặt thông báo & chuông')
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

  const handleSnoozeAlarm = () => {
    if (!activeAlarm) return
    if (activeAlarm.sessionId) {
      snoozeMapRef.current.set(activeAlarm.sessionId, Date.now() + 5 * 60_000)
      showToast('Sẽ nhắc lại sau 5 phút')
    }
    setActiveAlarm(null)
  }

  const periodTitleShort =
    calendarView === 'day'
      ? `${cursorDate.getDate()}/${currentMonth}`
      : calendarView === 'week'
        ? `${weekStart.getDate()}/${weekStart.getMonth() + 1}–${weekEnd.getDate()}/${weekEnd.getMonth() + 1}`
        : `T${currentMonth}/${currentYear}`
  const periodTitleFull =
    calendarView === 'day'
      ? `${cursorDate.getDate()}/${currentMonth}/${currentYear}`
      : periodTitleShort

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-6">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30 safe-top-header">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="flex items-center gap-2 min-w-0 cursor-pointer group"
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
              onClick={() => switchMainTab('calendar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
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
              onClick={() => switchMainTab('students')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              Quản lý
            </button>
          </nav>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleOpenAddSession(formatDateISO(cursorDate), 17 * 60 + 30)}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer mr-1"
            >
              <Plus className="w-4 h-4" />
              Thêm lịch
            </button>
            <button
              type="button"
              onClick={() => setCloudOpen(true)}
              className={`relative p-2 rounded-xl transition cursor-pointer ${
                syncStatus === 'error'
                  ? 'text-rose-600 bg-rose-50'
                  : cloudConfig
                    ? 'text-emerald-600 hover:bg-emerald-50'
                    : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
              }`}
              title={
                cloudConfig
                  ? `Cloud DB: @${cloudConfig.username || 'github'} (${syncStatus})`
                  : 'Kết nối Cloud DB (Private GitHub Gist)'
              }
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
              ) : syncStatus === 'error' ? (
                <CloudOff className="w-5 h-5" />
              ) : (
                <Cloud className="w-5 h-5" />
              )}
              {cloudConfig && syncStatus !== 'error' && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5 ring-2 ring-white" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
              title="Thông báo & Tiếng chuông"
            >
              <Bell className="w-5 h-5" />
              {(state.notifications.enabled || state.notifications.tuitionReminderEnabled) && (
                <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-1.5 ring-2 ring-white" />
              )}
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

      {activeAlarm && (
        <div className="max-w-6xl w-full mx-auto px-3.5 sm:px-5 pt-3 animate-banner-in">
          <div
            className={`rounded-2xl p-3.5 shadow-md border flex flex-wrap items-center justify-between gap-2.5 ${
              activeAlarm.kind === 'tuition'
                ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white border-rose-500'
                : 'bg-indigo-600 text-white border-indigo-700'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <BellRing className="w-5 h-5 shrink-0 animate-bounce" />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeAlarm.title}</div>
                <div className="text-xs opacity-90 truncate">{activeAlarm.subtitle}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeAlarm.kind === 'class' && activeAlarm.sessionId && (
                <button
                  type="button"
                  onClick={handleSnoozeAlarm}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white cursor-pointer"
                >
                  Báo lại 5p
                </button>
              )}
              {activeAlarm.kind === 'tuition' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveAlarm(null)
                    handleOpenSettlementFor(
                      unpaidCurrentMonth.items[0]?.student.id,
                      todayYear,
                      todayMonth,
                    )
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-rose-700 cursor-pointer"
                >
                  Thu ngay
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveAlarm(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white cursor-pointer"
              >
                Tắt
              </button>
            </div>
          </div>
        </div>
      )}

      {shouldShowTuitionHighlight && !activeAlarm && (
        <div className="max-w-6xl w-full mx-auto px-3.5 sm:px-5 pt-3 animate-banner-in">
          <div className="rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-3.5 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                <Wallet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                  ĐẾN HẠN THU HỌC PHÍ THÁNG {todayMonth}!
                </div>
                <div className="text-xs text-white/95 mt-0.5">
                  Còn <strong>{unpaidCurrentMonth.items.length} học sinh</strong> chưa đóng (
                  {unpaidCurrentMonth.items.map((x) => x.student.name).join(', ')}) •{' '}
                  <strong>{formatCurrency(unpaidCurrentMonth.totalPending)}đ</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleOpenSettlementFor(
                    unpaidCurrentMonth.items[0]?.student.id,
                    todayYear,
                    todayMonth,
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white text-rose-600 hover:bg-rose-50 shadow-xs cursor-pointer whitespace-nowrap"
              >
                Thu ngay <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTuitionBannerDismissed(true)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/20 cursor-pointer"
                title="Ẩn tạm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main
        key={activeTab}
        className={`max-w-6xl w-full mx-auto px-3.5 sm:px-5 py-3 flex-1 space-y-2.5 ${
          pageDirection === 'forward'
            ? 'animate-page-forward'
            : pageDirection === 'backward'
              ? 'animate-page-backward'
              : 'animate-tab-enter'
        }`}
      >
        {activeTab === 'calendar' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  Hôm nay
                </button>
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shrink-0">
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

                <label className="relative inline-flex items-center cursor-pointer px-1.5 py-1 rounded-lg hover:bg-slate-200/60 transition shrink-0">
                  <span className="text-xs font-bold text-slate-900 sm:hidden whitespace-nowrap">
                    {periodTitleShort}
                  </span>
                  <span className="hidden sm:inline text-sm font-bold text-slate-900 whitespace-nowrap">
                    {periodTitleFull}
                  </span>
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

              <div className="inline-flex items-center bg-slate-200/75 p-0.5 rounded-xl shrink-0">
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
                    className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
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
                onQuickUpdateSessionTime={handleQuickUpdateSessionTime}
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
              className="sm:hidden fixed right-4 bottom-20 z-30 w-13 h-13 rounded-full bg-indigo-600 text-white shadow-lg flex items-center justify-center active:scale-90 transition-transform duration-150 animate-fab-pop cursor-pointer"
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

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl flex items-center gap-3 max-w-[92vw] animate-toast-in">
          <span className="truncate">{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              onClick={() => {
                toast.undoAction?.()
                setToast(null)
              }}
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-bold shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác
            </button>
          )}
        </div>
      )}

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-2 pt-1.5 safe-bottom-nav">
        <div className="relative grid grid-cols-3">
          <div
            aria-hidden="true"
            style={{
              transform: `translateX(${TAB_ORDER[activeTab] * 100}%)`,
            }}
            className="absolute -top-1.5 left-0 w-1/3 flex justify-center transition-transform duration-300 ease-out pointer-events-none"
          >
            <span className="w-10 h-1 rounded-full bg-indigo-600" />
          </div>
          <button
            type="button"
            onClick={() => switchMainTab('calendar')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold transition-all duration-200 active:scale-90 cursor-pointer ${
              activeTab === 'calendar' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <CalendarDays
              className={`w-5 h-5 transition-transform duration-200 ${
                activeTab === 'calendar' ? 'scale-110' : ''
              }`}
            />
            <span>Lịch</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenSettlementFor()}
            className={`relative flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold transition-all duration-200 active:scale-90 cursor-pointer ${
              activeTab === 'settlement' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <Receipt
              className={`w-5 h-5 transition-transform duration-200 ${
                activeTab === 'settlement' ? 'scale-110' : ''
              }`}
            />
            <span>Thanh toán</span>
            {unpaidCurrentMonth.items.length > 0 && (
              <span className="absolute top-0.5 right-6 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unpaidCurrentMonth.items.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => switchMainTab('students')}
            className={`flex flex-col items-center justify-center py-1 rounded-xl gap-0.5 text-[11px] font-semibold transition-all duration-200 active:scale-90 cursor-pointer ${
              activeTab === 'students' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <Users
              className={`w-5 h-5 transition-transform duration-200 ${
                activeTab === 'students' ? 'scale-110' : ''
              }`}
            />
            <span>Quản lý</span>
          </button>
        </div>
      </nav>

      <SessionModal
        isOpen={sessionModalOpen}
        editingSession={editingSession}
        initialDate={modalInitialDate}
        initialStartMinute={modalInitialStartMinute}
        students={state.students}
        locations={state.locations}
        notificationSettings={state.notifications}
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

      <NotificationModal
        isOpen={notifOpen}
        settings={state.notifications}
        sessions={state.sessions}
        studentsMap={studentsMap}
        currentYear={currentYear}
        currentMonth={currentMonth}
        appIconDataUrl={state.template.appIconDataUrl}
        onSave={handleSaveNotifications}
        onTestInAppBanner={() =>
          setActiveAlarm({
            id: `test-${Date.now()}`,
            kind: 'class',
            title: '⏰ Đến giờ dạy: Phúc (Thử chuông)',
            subtitle: '17:00–20:00 • Toán (2 ca) • Cơ sở Hồ Đắc Di',
          })
        }
        onClose={() => setNotifOpen(false)}
      />

      <CloudSyncModal
        isOpen={cloudOpen}
        config={cloudConfig}
        syncStatus={syncStatus}
        syncError={syncError}
        onConnect={handleConnectCloud}
        onPullNow={handlePullCloudNow}
        onPushNow={handlePushCloudNow}
        onToggleAutoSync={handleToggleAutoSync}
        onDisconnect={handleDisconnectCloud}
        onClose={() => setCloudOpen(false)}
      />
    </div>
  )
}

export default App
