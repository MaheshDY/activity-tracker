'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import { supabase, Activity, Completion } from '@/lib/supabase'
import { formatDate, shouldActivityAppearOnDate, getDaysInMonth } from '@/lib/utils'
import { format, subDays, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'

function getMonthStats(acts: Activity[], comps: Completion[], year: number, month: number) {
  const days = getDaysInMonth(year, month)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  let totalPts = 0, maxPts = 0, fullDays = 0
  const dayRows: { date: Date; done: number; total: number; pts: number }[] = []

  for (const day of days) {
    if (day > today) continue
    const dateStr = formatDate(day)
    const dayActs = acts.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, day))
    const done = dayActs.filter(a => comps.some(c => c.activity_id === a.id && c.completed_date === dateStr))
    const pts = done.reduce((s, a) => s + (a.points || 1), 0)
    const max = dayActs.reduce((s, a) => s + (a.points || 1), 0)
    totalPts += pts; maxPts += max
    if (done.length === dayActs.length && dayActs.length > 0) fullDays++
    dayRows.push({ date: day, done: done.length, total: dayActs.length, pts })
  }
  return { totalPts, maxPts, fullDays, dayRows }
}

export default function ProgressPage() {
  const { user, profile, partner, loading } = useAuth()
  const router = useRouter()
  const today = new Date(); today.setHours(0, 0, 0, 0)

  const [monthYear, setMonthYear] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [myActs, setMyActs] = useState<Activity[]>([])
  const [myComps, setMyComps] = useState<Completion[]>([])
  const [partnerActs, setPartnerActs] = useState<Activity[]>([])
  const [partnerComps, setPartnerComps] = useState<Completion[]>([])
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => { if (!loading && !user) router.push('/login') }, [user, loading, router])

  const fetchAll = useCallback(async () => {
    if (!user) return
    setDataLoading(true)
    const yearAgo = formatDate(subDays(today, 365))
    const [{ data: a1 }, { data: c1 }] = await Promise.all([
      supabase.from('activities').select('*').eq('user_id', user.id).eq('is_active', true).order('created_at'),
      supabase.from('completions').select('*').eq('user_id', user.id).gte('completed_date', yearAgo),
    ])
    setMyActs(a1 || []); setMyComps(c1 || [])
    if (partner) {
      const [{ data: a2 }, { data: c2 }] = await Promise.all([
        supabase.from('activities').select('*').eq('user_id', partner.id).eq('is_active', true).order('created_at'),
        supabase.from('completions').select('*').eq('user_id', partner.id).gte('completed_date', yearAgo),
      ])
      setPartnerActs(a2 || []); setPartnerComps(c2 || [])
    }
    setDataLoading(false)
  }, [user, partner])

  useEffect(() => { fetchAll() }, [fetchAll])

  const isCurrentMonth = monthYear.year === today.getFullYear() && monthYear.month === today.getMonth()
  const navigate = (dir: -1 | 1) => setMonthYear(prev => {
    const d = new Date(prev.year, prev.month + dir)
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const myStats = getMonthStats(myActs, myComps, monthYear.year, monthYear.month)
  const pStats = getMonthStats(partnerActs, partnerComps, monthYear.year, monthYear.month)
  const days = getDaysInMonth(monthYear.year, monthYear.month)
  const myName = profile?.display_name || user?.email?.split('@')[0] || 'You'
  const partnerName = partner?.display_name || 'Partner'

  const heatColor = (done: number, total: number) => {
    if (total === 0) return 'bg-gray-100 text-gray-400'
    const r = done / total
    if (r === 0) return 'bg-gray-100 text-gray-500'
    if (r < 0.34) return 'bg-purple-100 text-purple-700'
    if (r < 0.67) return 'bg-purple-300 text-purple-800'
    if (r < 1) return 'bg-purple-500 text-white'
    return 'bg-purple-700 text-white'
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <div className="lg:pl-56 pb-20 lg:pb-0">
        <div className="bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-black text-gray-900">Progress</h1>
            <p className="text-sm text-gray-400">Monthly breakdown</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors">
              <ChevronLeft size={16} className="text-gray-500" />
            </button>
            <span className="text-sm font-bold text-gray-700 w-36 text-center">
              {format(new Date(monthYear.year, monthYear.month, 1), 'MMMM yyyy')}
            </span>
            <button onClick={() => navigate(1)} disabled={isCurrentMonth} className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30 transition-colors">
              <ChevronRight size={16} className="text-gray-500" />
            </button>
          </div>
        </div>

        {dataLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="p-5 space-y-5">
            {/* summary cards */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                { label: `${myName} pts`, value: myStats.totalPts, sub: `of ${myStats.maxPts} possible`, color: 'text-purple-600' },
                { label: `${myName} full days`, value: myStats.fullDays, sub: 'perfect days', color: 'text-purple-600' },
                ...(partner ? [
                  { label: `${partnerName} pts`, value: pStats.totalPts, sub: `of ${pStats.maxPts} possible`, color: 'text-pink-500' },
                  { label: `${partnerName} full days`, value: pStats.fullDays, sub: 'perfect days', color: 'text-pink-500' },
                ] : []),
              ].map(s => (
                <div key={s.label} className="bg-white rounded-2xl border border-gray-100 p-4">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">{s.label}</p>
                  <p className={`text-3xl font-black mt-1 ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
                </div>
              ))}
            </div>

            {/* calendars */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {[
                { name: myName, stats: myStats, color: 'purple' as const },
                ...(partner ? [{ name: partnerName, stats: pStats, color: 'pink' as const }] : []),
              ].map(({ name, stats, color }) => (
                <div key={name} className="bg-white rounded-2xl border border-gray-100 p-5">
                  <h3 className="font-black text-gray-900 mb-4">{name}'s calendar</h3>
                  <div className="grid grid-cols-7 gap-1 mb-1">
                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                      <div key={d} className="text-center text-[10px] font-semibold text-gray-400 py-1">{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: days[0].getDay() }).map((_, i) => <div key={`e${i}`} />)}
                    {days.map(day => {
                      const isFuture = day > today
                      const isToday = formatDate(day) === formatDate(today)
                      const row = stats.dayRows.find(r => formatDate(r.date) === formatDate(day))
                      const cls = isFuture ? 'bg-gray-50 text-gray-300' : heatColor(row?.done ?? 0, row?.total ?? 0)
                      return (
                        <div key={day.toISOString()}
                          className={`aspect-square rounded-lg flex flex-col items-center justify-center text-[9px] font-bold ${cls} ${isToday ? 'ring-2 ring-purple-500' : ''}`}>
                          <span>{day.getDate()}</span>
                          {!isFuture && row && row.total > 0 && (
                            <span className="text-[8px] opacity-70">{row.done}/{row.total}</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex items-center gap-2 mt-3 justify-end">
                    <span className="text-[9px] text-gray-400">Less</span>
                    {['bg-gray-100', 'bg-purple-100', 'bg-purple-300', 'bg-purple-500', 'bg-purple-700'].map(c => (
                      <div key={c} className={`w-3 h-3 rounded-sm ${c}`} />
                    ))}
                    <span className="text-[9px] text-gray-400">More</span>
                  </div>
                </div>
              ))}
            </div>

            {/* daily breakdown table */}
            <div className="bg-white rounded-2xl border border-gray-100 p-5">
              <h3 className="font-black text-gray-900 mb-4">Daily breakdown</h3>
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {[...myStats.dayRows].reverse().map(row => {
                  const isToday = formatDate(row.date) === formatDate(today)
                  const pRow = pStats.dayRows.find(r => formatDate(r.date) === formatDate(row.date))
                  return (
                    <div key={row.date.toISOString()}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl ${isToday ? 'bg-purple-50 border border-purple-100' : 'hover:bg-gray-50'}`}>
                      <div className="w-24 shrink-0">
                        <p className="text-xs font-semibold text-gray-700">{format(row.date, 'EEE, MMM d')}</p>
                        {isToday && <p className="text-[9px] text-purple-500 font-bold">Today</p>}
                      </div>
                      {/* my bar */}
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] text-gray-400 w-10 shrink-0">{myName.split(' ')[0]}</span>
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-purple-500 rounded-full" style={{ width: `${row.total > 0 ? (row.done / row.total) * 100 : 0}%` }} />
                          </div>
                          <span className="text-[9px] font-bold text-purple-600 w-12 text-right">{row.pts}pts</span>
                        </div>
                        {partner && pRow && (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[9px] text-gray-400 w-10 shrink-0">{partnerName.split(' ')[0]}</span>
                            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-pink-400 rounded-full" style={{ width: `${pRow.total > 0 ? (pRow.done / pRow.total) * 100 : 0}%` }} />
                            </div>
                            <span className="text-[9px] font-bold text-pink-500 w-12 text-right">{pRow.pts}pts</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
