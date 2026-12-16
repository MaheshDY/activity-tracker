'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase, Activity, Completion } from '@/lib/supabase'
import { formatDate, shouldActivityAppearOnDate } from '@/lib/utils'
import { format, subDays, addDays, startOfMonth, getDaysInMonth as getDIM } from 'date-fns'
import { CheckCircle2, Circle, Settings, LogOut, ChevronLeft, ChevronRight, Flame, Users, Plus } from 'lucide-react'

// ─── activity colour palette (cycles) ────────────────────────────────────────
const PALETTE = [
  { bg: 'bg-violet-500',  bar: 'bg-violet-500',  text: 'text-violet-300',  light: 'bg-violet-500/20',  border: 'border-violet-500/40' },
  { bg: 'bg-sky-500',     bar: 'bg-sky-500',      text: 'text-sky-300',     light: 'bg-sky-500/20',     border: 'border-sky-500/40' },
  { bg: 'bg-emerald-500', bar: 'bg-emerald-500',  text: 'text-emerald-300', light: 'bg-emerald-500/20', border: 'border-emerald-500/40' },
  { bg: 'bg-amber-500',   bar: 'bg-amber-500',    text: 'text-amber-300',   light: 'bg-amber-500/20',   border: 'border-amber-500/40' },
  { bg: 'bg-rose-500',    bar: 'bg-rose-500',     text: 'text-rose-300',    light: 'bg-rose-500/20',    border: 'border-rose-500/40' },
  { bg: 'bg-pink-500',    bar: 'bg-pink-500',     text: 'text-pink-300',    light: 'bg-pink-500/20',    border: 'border-pink-500/40' },
  { bg: 'bg-cyan-500',    bar: 'bg-cyan-500',     text: 'text-cyan-300',    light: 'bg-cyan-500/20',    border: 'border-cyan-500/40' },
  { bg: 'bg-orange-500',  bar: 'bg-orange-500',   text: 'text-orange-300',  light: 'bg-orange-500/20',  border: 'border-orange-500/40' },
]

// ─── bar chart: 30-day activity history ──────────────────────────────────────
function BarChart({ activities, completions, selectedDate }: {
  activities: Activity[]
  completions: Completion[]
  selectedDate: Date
}) {
  const days = Array.from({ length: 30 }, (_, i) => subDays(selectedDate, 29 - i))
  const maxPossible = Math.max(...days.map(d =>
    activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, d)).length
  ), 1)

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800 p-5">
      <div className="flex items-end justify-between gap-1 h-28">
        {days.map((day, i) => {
          const dateStr = formatDate(day)
          const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, day))
          const done = acts.filter(a => completions.some(c => c.activity_id === a.id && c.completed_date === dateStr)).length
          const total = acts.length
          const pct = total > 0 ? done / total : 0
          const isSelected = dateStr === formatDate(selectedDate)
          const isFuture = day > selectedDate
          const isToday = dateStr === formatDate(new Date())

          const barColor = isFuture ? 'bg-gray-800'
            : pct === 1 ? 'bg-indigo-500'
            : pct >= 0.5 ? 'bg-indigo-700'
            : done > 0 ? 'bg-indigo-900'
            : total > 0 ? 'bg-gray-700'
            : 'bg-gray-800'

          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
              <div className="relative w-full flex flex-col justify-end" style={{ height: '88px' }}>
                {/* tooltip */}
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-700 text-white text-[9px] px-1.5 py-0.5 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  {format(day, 'MMM d')}: {done}/{total}
                </div>
                <div
                  className={`w-full rounded-sm transition-all ${barColor} ${isSelected ? 'ring-1 ring-white/60' : ''}`}
                  style={{ height: `${Math.max(pct * 100, total > 0 && !isFuture ? 8 : 4)}%` }}
                />
              </div>
              {(i % 5 === 0 || isToday) && (
                <span className={`text-[8px] ${isToday ? 'text-indigo-400 font-bold' : 'text-gray-600'}`}>
                  {isToday ? 'Today' : format(day, 'd')}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-[10px] text-gray-500">30-day history</span>
        <div className="flex items-center gap-2">
          {[['bg-gray-700','0%'],['bg-indigo-900','1-49%'],['bg-indigo-700','50-99%'],['bg-indigo-500','100%']].map(([cls, label]) => (
            <div key={label} className="flex items-center gap-1">
              <div className={`w-2.5 h-2.5 rounded-sm ${cls}`} />
              <span className="text-[9px] text-gray-500">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── activity row with coloured progress bar ─────────────────────────────────
function ActivityRow({ activity, done, onToggle, isMe, colorIdx, monthDone, monthTotal }: {
  activity: Activity
  done: boolean
  onToggle: () => void
  isMe: boolean
  colorIdx: number
  monthDone: number
  monthTotal: number
}) {
  const c = PALETTE[colorIdx % PALETTE.length]
  const pct = monthTotal > 0 ? (monthDone / monthTotal) * 100 : 0

  return (
    <div className={`rounded-xl border ${c.border} ${done ? c.light : 'bg-gray-900/60'} overflow-hidden transition-all`}>
      <button
        onClick={onToggle}
        disabled={!isMe}
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
      >
        {done
          ? <CheckCircle2 size={18} className={c.text} />
          : <Circle size={18} className="text-gray-600" />}
        <span className={`flex-1 text-sm font-medium ${done ? 'line-through text-gray-400' : 'text-gray-100'}`}>
          {activity.name}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] text-gray-500">{monthDone}/{monthTotal}d</span>
          {done && <span className={`text-xs font-bold ${c.text}`}>+1 ✓</span>}
        </div>
      </button>
      {/* month progress bar */}
      <div className="h-1 bg-gray-800">
        <div className={`h-full ${c.bar} transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ─── user panel ───────────────────────────────────────────────────────────────
function UserPanel({ userId, displayName, accentColor, activities, completions, selectedDate, isMe, onToggle, onAddActivity }: {
  userId: string
  displayName: string
  accentColor: string
  activities: Activity[]
  completions: Completion[]
  selectedDate: Date
  isMe: boolean
  onToggle: (actId: string) => void
  onAddActivity: () => void
}) {
  const dateStr = formatDate(selectedDate)
  const todayActs = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, selectedDate))
  const doneTodayCount = todayActs.filter(a => completions.some(c => c.activity_id === a.id && c.completed_date === dateStr)).length

  // streak from selectedDate backwards
  let streak = 0
  const d = new Date(selectedDate)
  outer: while (true) {
    const dStr = formatDate(d)
    const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, d))
    if (acts.length === 0) { d.setDate(d.getDate() - 1); if (streak > 365) break; continue }
    const doneAll = acts.every(a => completions.some(c => c.activity_id === a.id && c.completed_date === dStr))
    if (doneAll) { streak++; d.setDate(d.getDate() - 1) } else break outer
  }

  // month stats
  const now = selectedDate
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const daysInMonth = getDIM(now)
  let monthPts = 0, monthPossible = 0
  for (let i = 1; i <= Math.min(now.getDate(), daysInMonth); i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), i)
    const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, day))
    const dStr = formatDate(day)
    monthPossible += acts.length
    monthPts += acts.filter(a => completions.some(c => c.activity_id === a.id && c.completed_date === dStr)).length
  }

  // per-activity month stats
  const getMonthStats = (actId: string) => {
    let done = 0, total = 0
    for (let i = 1; i <= Math.min(now.getDate(), daysInMonth); i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), i)
      const act = activities.find(a => a.id === actId)
      if (!act || !shouldActivityAppearOnDate(act.frequency, act.days_of_week, day)) continue
      total++
      const dStr = formatDate(day)
      if (completions.some(c => c.activity_id === actId && c.completed_date === dStr)) done++
    }
    return { done, total }
  }

  const isSelectedToday = formatDate(selectedDate) === formatDate(new Date())

  return (
    <div className="flex flex-col gap-4">
      {/* name + stats */}
      <div className={`rounded-2xl border ${accentColor === 'indigo' ? 'border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 to-gray-900' : 'border-rose-500/30 bg-gradient-to-br from-rose-950/60 to-gray-900'} p-4`}>
        <div className="flex items-center gap-2 mb-4">
          <div className={`w-3 h-3 rounded-full ${accentColor === 'indigo' ? 'bg-indigo-400' : 'bg-rose-400'}`} />
          <h2 className="font-bold text-white text-lg">{displayName}</h2>
          {isMe && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-800 text-gray-400">you</span>}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Today', value: `${doneTodayCount}/${todayActs.length}`, sub: 'pts', color: 'text-white' },
            { label: 'Streak', value: streak, sub: 'days', color: accentColor === 'indigo' ? 'text-indigo-300' : 'text-rose-300' },
            { label: 'Month pts', value: monthPts, sub: `of ${monthPossible}`, color: 'text-yellow-300' },
            { label: 'Completion', value: `${monthPossible > 0 ? Math.round(monthPts / monthPossible * 100) : 0}%`, sub: 'this month', color: 'text-green-300' },
          ].map(s => (
            <div key={s.label} className="bg-gray-900/70 rounded-xl p-2.5 text-center">
              <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
              <div className="text-[9px] text-gray-500 mt-0.5">{s.label}</div>
              <div className="text-[8px] text-gray-600">{s.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* activity list */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            {isSelectedToday ? "Today's Activities" : format(selectedDate, 'MMM d') + ' Activities'}
          </p>
          {isMe && (
            <button onClick={onAddActivity} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors">
              <Plus size={12} /> Add
            </button>
          )}
        </div>
        <div className="space-y-2">
          {todayActs.length === 0 ? (
            <div className="text-center py-8 text-gray-600 text-sm">
              No activities yet.{isMe && <button onClick={onAddActivity} className="text-indigo-400 ml-1 hover:text-indigo-300">Add one →</button>}
            </div>
          ) : (
            todayActs.map((act, i) => {
              const isDone = completions.some(c => c.activity_id === act.id && c.completed_date === dateStr)
              const { done: mDone, total: mTotal } = getMonthStats(act.id)
              return (
                <ActivityRow
                  key={act.id}
                  activity={act}
                  done={isDone}
                  onToggle={() => onToggle(act.id)}
                  isMe={isMe}
                  colorIdx={i}
                  monthDone={mDone}
                  monthTotal={mTotal}
                />
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, profile, partner, loading, signOut } = useAuth()
  const router = useRouter()

  const todayReal = new Date(); todayReal.setHours(0, 0, 0, 0)
  const [selectedDate, setSelectedDate] = useState(todayReal)

  const [myActivities, setMyActivities] = useState<Activity[]>([])
  const [myCompletions, setMyCompletions] = useState<Completion[]>([])
  const [partnerActivities, setPartnerActivities] = useState<Activity[]>([])
  const [partnerCompletions, setPartnerCompletions] = useState<Completion[]>([])
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  const fetchAll = useCallback(async () => {
    if (!user) return
    setDataLoading(true)
    const yearAgo = formatDate(subDays(todayReal, 365))

    const [{ data: myActs }, { data: myComps }] = await Promise.all([
      supabase.from('activities').select('*').eq('user_id', user.id).eq('is_active', true).order('created_at'),
      supabase.from('completions').select('*').eq('user_id', user.id).gte('completed_date', yearAgo),
    ])
    setMyActivities(myActs || [])
    setMyCompletions(myComps || [])

    if (partner) {
      const [{ data: pActs }, { data: pComps }] = await Promise.all([
        supabase.from('activities').select('*').eq('user_id', partner.id).eq('is_active', true).order('created_at'),
        supabase.from('completions').select('*').eq('user_id', partner.id).gte('completed_date', yearAgo),
      ])
      setPartnerActivities(pActs || [])
      setPartnerCompletions(pComps || [])
    }
    setDataLoading(false)
  }, [user, partner])

  useEffect(() => { fetchAll() }, [fetchAll])

  const toggleMyActivity = async (activityId: string) => {
    if (!user) return
    const dateStr = formatDate(selectedDate)
    const existing = myCompletions.find(c => c.activity_id === activityId && c.completed_date === dateStr)
    if (existing) {
      await supabase.from('completions').delete().eq('id', existing.id)
      setMyCompletions(prev => prev.filter(c => c.id !== existing.id))
    } else {
      const { data } = await supabase.from('completions').insert({
        user_id: user.id, activity_id: activityId, completed_date: dateStr,
      }).select().single()
      if (data) setMyCompletions(prev => [...prev, data])
    }
  }

  const isToday = formatDate(selectedDate) === formatDate(todayReal)
  const myName = profile?.display_name || user?.email?.split('@')[0] || 'You'
  const partnerName = partner?.display_name || 'Partner'

  if (loading || !user) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* ── header ── */}
      <header className="sticky top-0 z-20 bg-gray-950/95 backdrop-blur border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <span className="text-xl">🎯</span>
          <span className="font-bold text-base flex-1">Activity Tracker</span>
          {!partner && (
            <button onClick={() => router.push('/settings')}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 bg-amber-900/30 border border-amber-700/40 text-amber-400 rounded-lg hover:bg-amber-900/50 transition-colors">
              <Users size={12} /> Link partner
            </button>
          )}
          <button onClick={() => router.push('/activities')} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors" title="Manage activities">
            <Settings size={18} />
          </button>
          <button onClick={signOut} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors" title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 space-y-5">
        {/* ── date navigator ── */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedDate(d => subDays(d, 1))}
            className="p-2 rounded-xl bg-gray-900 border border-gray-800 text-gray-400 hover:text-white hover:border-gray-700 transition-colors">
            <ChevronLeft size={18} />
          </button>
          <div className="flex-1 text-center">
            <h1 className="font-bold text-xl text-white">
              {isToday ? 'Today' : format(selectedDate, 'EEEE')}
            </h1>
            <p className="text-xs text-gray-400">{format(selectedDate, 'MMMM d, yyyy')}</p>
          </div>
          <button
            onClick={() => setSelectedDate(d => { const n = addDays(d, 1); return n > todayReal ? todayReal : n })}
            disabled={isToday}
            className="p-2 rounded-xl bg-gray-900 border border-gray-800 text-gray-400 hover:text-white hover:border-gray-700 disabled:opacity-30 transition-colors">
            <ChevronRight size={18} />
          </button>
          {!isToday && (
            <button onClick={() => setSelectedDate(todayReal)}
              className="px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition-colors">
              Today
            </button>
          )}
        </div>

        {dataLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* ── bar chart ── */}
            <BarChart activities={myActivities} completions={myCompletions} selectedDate={selectedDate} />

            {/* ── user panels ── */}
            <div className={`grid gap-5 ${partner ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto w-full'}`}>
              <UserPanel
                userId={user.id}
                displayName={myName}
                accentColor="indigo"
                activities={myActivities}
                completions={myCompletions}
                selectedDate={selectedDate}
                isMe={true}
                onToggle={toggleMyActivity}
                onAddActivity={() => router.push('/activities')}
              />
              {partner && (
                <UserPanel
                  userId={partner.id}
                  displayName={partnerName}
                  accentColor="rose"
                  activities={partnerActivities}
                  completions={partnerCompletions}
                  selectedDate={selectedDate}
                  isMe={false}
                  onToggle={() => {}}
                  onAddActivity={() => {}}
                />
              )}
            </div>

            {/* ── no partner nudge ── */}
            {!partner && (
              <div className="max-w-2xl mx-auto w-full bg-gray-900 border border-dashed border-gray-700 rounded-2xl p-6 text-center">
                <Users className="mx-auto mb-2 text-gray-600" size={24} />
                <p className="text-sm text-gray-400 font-medium">Link your partner to see their progress here</p>
                <button onClick={() => router.push('/settings')}
                  className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition-colors">
                  Go to Settings →
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
