'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import { supabase, Activity, Completion } from '@/lib/supabase'
import { formatDate, shouldActivityAppearOnDate } from '@/lib/utils'
import { format, subDays, addDays } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Flame, Users, AlertCircle } from 'lucide-react'

// ── activity icon map ──────────────────────────────────────────────────────
const ICONS: Record<string, string> = {
  gym: '🏋️', zumba: '🏋️', walk: '🚶', run: '🏃',
  german: '📚', study: '📖', google: '💻', leetcode: '</>', read: '📖',
  sleep: '🌙', wake: '☀️', meditat: '🧘', water: '💧',
  default: '✨',
}
function activityIcon(name: string) {
  const n = name.toLowerCase()
  for (const [key, icon] of Object.entries(ICONS)) {
    if (n.includes(key)) return icon
  }
  return ICONS.default
}

// ── category colours ───────────────────────────────────────────────────────
const CAT_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  Fitness:  { bg: 'bg-violet-100',  text: 'text-violet-700',  dot: '#7c3aed' },
  Learning: { bg: 'bg-emerald-100', text: 'text-emerald-700', dot: '#059669' },
  Wellness: { bg: 'bg-amber-100',   text: 'text-amber-700',   dot: '#d97706' },
  Other:    { bg: 'bg-pink-100',    text: 'text-pink-700',    dot: '#db2777' },
}
function catStyle(cat: string) {
  return CAT_COLORS[cat] ?? CAT_COLORS.Other
}

// ── SVG donut chart ────────────────────────────────────────────────────────
function DonutChart({ data, total }: { data: { label: string; value: number; color: string }[]; total: number }) {
  const r = 54; const cx = 70; const cy = 70; const stroke = 18
  const circ = 2 * Math.PI * r
  let offset = 0
  const slices = data.filter(d => d.value > 0).map(d => {
    const pct = d.value / (total || 1)
    const dash = pct * circ
    const gap = circ - dash
    const slice = { ...d, dash, gap, offset }
    offset += dash
    return slice
  })

  return (
    <div className="flex items-center gap-6">
      <svg width={140} height={140} viewBox="0 0 140 140">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f3f4f6" strokeWidth={stroke} />
        {slices.map((s, i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={s.color} strokeWidth={stroke}
            strokeDasharray={`${s.dash} ${s.gap}`}
            strokeDashoffset={-s.offset + circ / 4}
            strokeLinecap="butt" />
        ))}
        <text x={cx} y={cy - 6} textAnchor="middle" className="text-lg font-black fill-gray-900" fontSize={18} fontWeight={900}>{total}</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize={9} fill="#6b7280">pts</text>
        <text x={cx} y={cy + 22} textAnchor="middle" fontSize={9} fill="#6b7280">Today</text>
      </svg>
      <div className="space-y-2">
        {data.map(d => (
          <div key={d.label} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full shrink-0" style={{ background: d.color }} />
            <span className="text-gray-600 font-medium w-20 truncate">{d.label}</span>
            <span className="font-bold text-gray-900">{d.value} pts</span>
            <span className="text-gray-400">({total ? Math.round(d.value / total * 100) : 0}%)</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── SVG grouped bar chart ─────────────────────────────────────────────────
function BarChart({ myData, partnerData, myName, partnerName, days }: {
  myData: number[]; partnerData: number[]; myName: string; partnerName: string; days: Date[]
}) {
  const maxVal = Math.max(...myData, ...partnerData, 1)
  const chartH = 140; const barW = 8; const gap = 2; const groupGap = 6
  const totalW = days.length * (barW * 2 + gap + groupGap)

  return (
    <div>
      <div className="flex items-center gap-4 mb-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
          <div className="w-3 h-3 rounded-sm bg-violet-500" />{myName}
        </div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
          <div className="w-3 h-3 rounded-sm bg-pink-400" />{partnerName}
        </div>
      </div>
      <div className="overflow-x-auto">
        <svg width={Math.max(totalW, 300)} height={chartH + 32}>
          {/* y-axis gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map(pct => (
            <line key={pct} x1={0} y1={chartH * (1 - pct)} x2={totalW} y2={chartH * (1 - pct)}
              stroke="#f3f4f6" strokeWidth={1} />
          ))}
          {days.map((day, i) => {
            const x = i * (barW * 2 + gap + groupGap)
            const myH = (myData[i] / maxVal) * chartH
            const pH = (partnerData[i] / maxVal) * chartH
            const isLast = i === days.length - 1
            return (
              <g key={i}>
                {/* my bar */}
                <rect x={x} y={chartH - myH} width={barW} height={myH}
                  rx={2} fill={isLast ? '#7c3aed' : '#c4b5fd'} />
                {/* partner bar */}
                <rect x={x + barW + gap} y={chartH - pH} width={barW} height={pH}
                  rx={2} fill={isLast ? '#ec4899' : '#fbcfe8'} />
                {/* x label every 5 days */}
                {(i % 5 === 0 || isLast) && (
                  <text x={x + barW} y={chartH + 14} textAnchor="middle" fontSize={8} fill="#9ca3af">
                    {format(day, 'd MMM')}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

// ── activity row ──────────────────────────────────────────────────────────
function ActivityRow({ activity, done, onToggle }: {
  activity: Activity; done: boolean; onToggle: () => void
}) {
  const c = catStyle(activity.category || 'Other')
  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0">
      <div className={`w-9 h-9 rounded-xl ${c.bg} flex items-center justify-center text-lg shrink-0`}>
        {activityIcon(activity.name)}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${done ? 'line-through text-gray-400' : 'text-gray-900'}`}>
          {activity.name}
        </p>
        <p className="text-xs text-gray-400">{activity.points} pts</p>
      </div>
      <button onClick={onToggle}
        className={`w-6 h-6 rounded flex items-center justify-center transition-all border-2
          ${done ? 'bg-purple-600 border-purple-600' : 'border-gray-300 hover:border-purple-400'}`}>
        {done && <span className="text-white text-xs font-bold">✓</span>}
      </button>
    </div>
  )
}

// ── user summary card ─────────────────────────────────────────────────────
function SummaryCard({ name, initial, color, todayPts, maxPts, streak }: {
  name: string; initial: string; color: 'purple' | 'pink'
  todayPts: number; maxPts: number; streak: number
}) {
  const pct = maxPts > 0 ? Math.round((todayPts / maxPts) * 100) : 0
  const isPurple = color === 'purple'
  return (
    <div className={`rounded-2xl border p-4 flex-1 min-w-0 ${isPurple ? 'border-purple-100 bg-purple-50/50' : 'border-pink-100 bg-pink-50/50'}`}>
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-white text-base
          ${isPurple ? 'bg-purple-600' : 'bg-pink-500'}`}>
          {initial}
        </div>
        <div className="flex-1">
          <p className="font-bold text-gray-900">{name}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-400">Today</p>
          <p className={`text-lg font-black ${isPurple ? 'text-purple-700' : 'text-pink-600'}`}>
            {todayPts}<span className="text-xs font-semibold text-gray-400">/{maxPts} pts</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-400">Streak</p>
          <p className="text-sm font-bold text-orange-500 flex items-center gap-1">
            <Flame size={14} /> {streak}d
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className={`flex-1 h-2 rounded-full ${isPurple ? 'bg-purple-100' : 'bg-pink-100'}`}>
          <div className={`h-full rounded-full transition-all ${isPurple ? 'bg-purple-600' : 'bg-pink-500'}`}
            style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs font-semibold text-gray-500 w-8 text-right">{pct}%</span>
      </div>
    </div>
  )
}

// ── main page ─────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, profile, partner, loading } = useAuth()
  const router = useRouter()

  const todayReal = new Date(); todayReal.setHours(0, 0, 0, 0)
  const [selectedDate, setSelectedDate] = useState(todayReal)
  const [myActivities, setMyActivities] = useState<Activity[]>([])
  const [myCompletions, setMyCompletions] = useState<Completion[]>([])
  const [partnerActivities, setPartnerActivities] = useState<Activity[]>([])
  const [partnerCompletions, setPartnerCompletions] = useState<Completion[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  useEffect(() => { if (!loading && !user) router.push('/login') }, [user, loading, router])

  const fetchAll = useCallback(async () => {
    if (!user) return
    setDataLoading(true); setFetchError(null)
    const yearAgo = formatDate(subDays(todayReal, 365))
    const [{ data: myActs, error: e1 }, { data: myComps, error: e2 }] = await Promise.all([
      supabase.from('activities').select('*').eq('user_id', user.id).eq('is_active', true).order('created_at'),
      supabase.from('completions').select('*').eq('user_id', user.id).gte('completed_date', yearAgo),
    ])
    if (e1 || e2) {
      setFetchError((e1 || e2)!.message)
      setDataLoading(false); return
    }
    setMyActivities(myActs || [])
    setMyCompletions(myComps || [])
    if (partner) {
      const [{ data: pActs, error: e3 }, { data: pComps, error: e4 }] = await Promise.all([
        supabase.from('activities').select('*').eq('user_id', partner.id).eq('is_active', true).order('created_at'),
        supabase.from('completions').select('*').eq('user_id', partner.id).gte('completed_date', yearAgo),
      ])
      if (e3 || e4) {
        setFetchError(`Partner data: ${(e3 || e4)!.message}`)
      } else {
        setPartnerActivities(pActs || [])
        setPartnerCompletions(pComps || [])
      }
    }
    setDataLoading(false)
  }, [user, partner])

  useEffect(() => { fetchAll() }, [fetchAll])

  // toggle for ANY user (self or partner — RLS allows it after schema v4)
  const toggle = async (activityId: string, ownerUserId: string, comps: Completion[], setComps: (fn: (p: Completion[]) => Completion[]) => void) => {
    const dateStr = formatDate(selectedDate)
    const existing = comps.find(c => c.activity_id === activityId && c.completed_date === dateStr)
    if (existing) {
      const { error } = await supabase.from('completions').delete().eq('id', existing.id)
      if (error) { setFetchError(`Could not uncheck: ${error.message}`); return }
      setComps(prev => prev.filter(c => c.id !== existing.id))
    } else {
      const { data, error } = await supabase.from('completions').insert({
        user_id: ownerUserId, activity_id: activityId, completed_date: dateStr,
      }).select().single()
      if (error) { setFetchError(`Could not check: ${error.message}`); return }
      if (data) setComps(prev => [...prev, data])
    }
  }

  // ── computed values ──────────────────────────────────────────────────────
  const dateStr = formatDate(selectedDate)
  const isToday = dateStr === formatDate(todayReal)

  function getDayPts(acts: Activity[], comps: Completion[], date: Date) {
    const d = formatDate(date)
    return acts
      .filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, date))
      .filter(a => comps.some(c => c.activity_id === a.id && c.completed_date === d))
      .reduce((sum, a) => sum + (a.points || 1), 0)
  }
  function getMaxPts(acts: Activity[], date: Date) {
    return acts
      .filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, date))
      .reduce((sum, a) => sum + (a.points || 1), 0)
  }
  function getStreak(acts: Activity[], comps: Completion[]) {
    let streak = 0
    const d = new Date(todayReal)
    for (let i = 0; i < 365; i++) {
      const dStr = formatDate(d)
      const todayActs = acts.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, d))
      if (todayActs.length === 0) { d.setDate(d.getDate() - 1); continue }
      const allDone = todayActs.every(a => comps.some(c => c.activity_id === a.id && c.completed_date === dStr))
      if (allDone) { streak++; d.setDate(d.getDate() - 1) } else break
    }
    return streak
  }

  const myTodayActs = myActivities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, selectedDate))
  const partnerTodayActs = partnerActivities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, selectedDate))
  const myTodayPts = getDayPts(myActivities, myCompletions, selectedDate)
  const myMaxPts = getMaxPts(myActivities, selectedDate)
  const partnerTodayPts = getDayPts(partnerActivities, partnerCompletions, selectedDate)
  const partnerMaxPts = getMaxPts(partnerActivities, selectedDate)
  const myStreak = getStreak(myActivities, myCompletions)
  const partnerStreak = getStreak(partnerActivities, partnerCompletions)

  // bar chart: last 30 days
  const chartDays = Array.from({ length: 30 }, (_, i) => subDays(todayReal, 29 - i))
  const myBarData = chartDays.map(d => getDayPts(myActivities, myCompletions, d))
  const partnerBarData = chartDays.map(d => getDayPts(partnerActivities, partnerCompletions, d))

  // donut: today's points by category
  const categories = ['Fitness', 'Learning', 'Wellness', 'Other']
  const catColors = ['#7c3aed', '#059669', '#d97706', '#db2777']
  const allTodayDone = [
    ...myTodayActs.filter(a => myCompletions.some(c => c.activity_id === a.id && c.completed_date === dateStr)),
    ...partnerTodayActs.filter(a => partnerCompletions.some(c => c.activity_id === a.id && c.completed_date === dateStr)),
  ]
  const donutData = categories.map((cat, i) => ({
    label: cat,
    value: allTodayDone.filter(a => (a.category || 'Other') === cat).reduce((s, a) => s + (a.points || 1), 0),
    color: catColors[i],
  }))
  const donutTotal = myTodayPts + partnerTodayPts

  const myName = profile?.display_name || user?.email?.split('@')[0] || 'You'
  const partnerName = partner?.display_name || 'Partner'

  if (loading || !user) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />

      <div className="lg:pl-56 pb-20 lg:pb-0">
        {/* ── top bar ── */}
        <div className="bg-white border-b border-gray-100 px-5 py-4 flex items-center gap-4 flex-wrap">
          <h1 className="text-2xl font-black text-gray-900 flex-1">Our daily activity</h1>

          {/* date nav */}
          <div className="flex items-center gap-2">
            <button onClick={() => setSelectedDate(d => subDays(d, 1))}
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors">
              <ChevronLeft size={16} className="text-gray-500" />
            </button>
            <div className="px-4 py-1.5 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 min-w-[160px] text-center">
              {format(selectedDate, 'EEE, d MMM yyyy')}
            </div>
            <button onClick={() => setSelectedDate(d => { const n = addDays(d, 1); return n > todayReal ? todayReal : n })}
              disabled={isToday}
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30 transition-colors">
              <ChevronRight size={16} className="text-gray-500" />
            </button>
            {!isToday && (
              <button onClick={() => setSelectedDate(todayReal)}
                className="px-3 py-1.5 border border-purple-300 text-purple-600 rounded-lg text-sm font-semibold hover:bg-purple-50 transition-colors">
                Today
              </button>
            )}
          </div>

          <button onClick={() => router.push('/activities')}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-bold transition-colors">
            <Plus size={16} /> Add activity
          </button>
        </div>

        {fetchError && (
          <div className="mx-5 mt-4 flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Database error: </span>{fetchError}
              <button onClick={() => setFetchError(null)} className="ml-2 underline text-xs">dismiss</button>
            </div>
          </div>
        )}

        {dataLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="p-5 space-y-5">
            {/* ── summary cards ── */}
            <div className="flex gap-4 flex-wrap">
              <SummaryCard name={myName} initial={myName[0].toUpperCase()} color="purple"
                todayPts={myTodayPts} maxPts={myMaxPts} streak={myStreak} />
              {partner ? (
                <SummaryCard name={partnerName} initial={partnerName[0].toUpperCase()} color="pink"
                  todayPts={partnerTodayPts} maxPts={partnerMaxPts} streak={partnerStreak} />
              ) : (
                <div className="flex-1 min-w-[200px] rounded-2xl border border-dashed border-gray-200 bg-white flex flex-col items-center justify-center p-6 gap-2 text-center cursor-pointer hover:border-purple-300 transition-colors"
                  onClick={() => router.push('/settings')}>
                  <Users size={22} className="text-gray-300" />
                  <p className="text-sm font-semibold text-gray-400">Link your partner</p>
                  <p className="text-xs text-gray-300">Go to Settings →</p>
                </div>
              )}
            </div>

            {/* ── activity panels ── */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* my panel */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="font-black text-gray-900">{myName}'s activities</h2>
                  <span className="text-xs font-semibold text-purple-600 bg-purple-50 px-2 py-1 rounded-lg">
                    Total: {myMaxPts} pts
                  </span>
                </div>
                <div>
                  {myTodayActs.length === 0 ? (
                    <div className="py-8 text-center text-gray-400 text-sm">
                      No activities. <button onClick={() => router.push('/activities')} className="text-purple-500 font-semibold">Add one →</button>
                    </div>
                  ) : (
                    myTodayActs.map(a => (
                      <ActivityRow key={a.id} activity={a}
                        done={myCompletions.some(c => c.activity_id === a.id && c.completed_date === dateStr)}
                        onToggle={() => toggle(a.id, user.id, myCompletions, fn => setMyCompletions(fn))} />
                    ))
                  )}
                </div>
              </div>

              {/* partner panel */}
              {partner ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-5">
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="font-black text-gray-900">{partnerName}'s activities</h2>
                    <span className="text-xs font-semibold text-pink-600 bg-pink-50 px-2 py-1 rounded-lg">
                      Total: {partnerMaxPts} pts
                    </span>
                  </div>
                  <div>
                    {partnerTodayActs.length === 0 ? (
                      <div className="py-8 text-center text-gray-400 text-sm">No activities set up yet.</div>
                    ) : (
                      partnerTodayActs.map(a => (
                        <ActivityRow key={a.id} activity={a}
                          done={partnerCompletions.some(c => c.activity_id === a.id && c.completed_date === dateStr)}
                          onToggle={() => toggle(a.id, partner.id, partnerCompletions, fn => setPartnerCompletions(fn))} />
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-5 flex flex-col items-center justify-center text-center gap-2">
                  <Users size={28} className="text-gray-200" />
                  <p className="font-bold text-gray-400">Partner's activities appear here</p>
                  <p className="text-xs text-gray-300">Link your partner in Settings to see both sides</p>
                </div>
              )}
            </div>

            {/* ── either of you can check note ── */}
            {partner && (
              <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
                <Users size={13} /> Either of you can check off each other's activities.
              </p>
            )}

            {/* ── charts row ── */}
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
              {/* bar chart */}
              <div className="xl:col-span-3 bg-white rounded-2xl border border-gray-100 p-5">
                <h3 className="font-black text-gray-900 mb-4">Points over the last 30 days</h3>
                <BarChart
                  myData={myBarData} partnerData={partnerBarData}
                  myName={myName} partnerName={partnerName} days={chartDays}
                />
              </div>

              {/* donut chart */}
              <div className="xl:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
                <h3 className="font-black text-gray-900 mb-4">Activity breakdown</h3>
                <DonutChart data={donutData} total={donutTotal} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
