'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase, Activity, Completion } from '@/lib/supabase'
import { formatDate, shouldActivityAppearOnDate, getDaysInMonth, getMonthLabel } from '@/lib/utils'
import { CheckCircle2, Circle, Settings, LogOut, ChevronLeft, ChevronRight, Calendar, List } from 'lucide-react'

type ViewMode = 'today' | 'month'

export default function Dashboard() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()

  const [activities, setActivities] = useState<Activity[]>([])
  const [completions, setCompletions] = useState<Completion[]>([])
  const [viewMode, setViewMode] = useState<ViewMode>('today')
  const [currentDate] = useState(new Date())
  const [monthYear, setMonthYear] = useState({ year: currentDate.getFullYear(), month: currentDate.getMonth() })
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  useEffect(() => {
    if (user) fetchData()
  }, [user, monthYear])

  const fetchData = async () => {
    setDataLoading(true)
    const [{ data: acts }, { data: comps }] = await Promise.all([
      supabase.from('activities').select('*').eq('user_id', user!.id).eq('is_active', true).order('created_at'),
      supabase.from('completions').select('*').eq('user_id', user!.id)
        .gte('completed_date', `${monthYear.year}-${String(monthYear.month + 1).padStart(2, '0')}-01`)
        .lte('completed_date', `${monthYear.year}-${String(monthYear.month + 1).padStart(2, '0')}-31`),
    ])
    setActivities(acts || [])
    setCompletions(comps || [])
    setDataLoading(false)
  }

  const toggleCompletion = async (activityId: string, date: Date) => {
    const dateStr = formatDate(date)
    const existing = completions.find(c => c.activity_id === activityId && c.completed_date === dateStr)

    if (existing) {
      await supabase.from('completions').delete().eq('id', existing.id)
      setCompletions(prev => prev.filter(c => c.id !== existing.id))
    } else {
      const { data } = await supabase.from('completions').insert({
        user_id: user!.id,
        activity_id: activityId,
        completed_date: dateStr,
      }).select().single()
      if (data) setCompletions(prev => [...prev, data])
    }
  }

  const isCompleted = (activityId: string, date: Date) => {
    return completions.some(c => c.activity_id === activityId && c.completed_date === formatDate(date))
  }

  const todayActivities = activities.filter(a =>
    shouldActivityAppearOnDate(a.frequency, a.days_of_week, currentDate)
  )
  const todayCompleted = todayActivities.filter(a => isCompleted(a.id, currentDate)).length
  const todayPoints = todayCompleted

  const monthDays = getDaysInMonth(monthYear.year, monthYear.month)
  const monthTotalPoints = completions.length

  const getDayScore = (day: Date) => {
    const dayActivities = activities.filter(a =>
      shouldActivityAppearOnDate(a.frequency, a.days_of_week, day)
    )
    const done = dayActivities.filter(a => isCompleted(a.id, day)).length
    return { done, total: dayActivities.length }
  }

  if (loading || !user) return null

  const isCurrentMonth = monthYear.year === currentDate.getFullYear() && monthYear.month === currentDate.getMonth()

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg">Activity Tracker</h1>
            <p className="text-xs text-gray-400">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => router.push('/activities')} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
              <Settings size={20} />
            </button>
            <button onClick={signOut} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-5">
        {/* View toggle */}
        <div className="flex gap-2 mb-5 bg-gray-900 rounded-xl p-1">
          <button
            onClick={() => setViewMode('today')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'today' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <List size={16} /> Today
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'month' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
          >
            <Calendar size={16} /> Month
          </button>
        </div>

        {viewMode === 'today' ? (
          <>
            {/* Today stats */}
            <div className="bg-gradient-to-br from-indigo-900/50 to-purple-900/50 border border-indigo-800/50 rounded-2xl p-5 mb-5">
              <p className="text-gray-300 text-sm mb-1">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
              <div className="flex items-end gap-2">
                <span className="text-5xl font-bold text-white">{todayPoints}</span>
                <span className="text-gray-400 mb-1">/ {todayActivities.length} pts today</span>
              </div>
              <div className="mt-3 h-2 bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: todayActivities.length ? `${(todayCompleted / todayActivities.length) * 100}%` : '0%' }}
                />
              </div>
            </div>

            {/* Activity checklist */}
            <div className="space-y-2">
              {dataLoading ? (
                <div className="text-center py-10 text-gray-500">Loading...</div>
              ) : todayActivities.length === 0 ? (
                <div className="text-center py-10 text-gray-500">
                  <p>No activities yet.</p>
                  <button onClick={() => router.push('/activities')} className="mt-2 text-indigo-400 hover:text-indigo-300 text-sm">Add your first activity →</button>
                </div>
              ) : (
                todayActivities.map(activity => {
                  const done = isCompleted(activity.id, currentDate)
                  return (
                    <button
                      key={activity.id}
                      onClick={() => toggleCompletion(activity.id, currentDate)}
                      className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl border transition-all ${
                        done
                          ? 'bg-indigo-900/30 border-indigo-700/50 text-white'
                          : 'bg-gray-900 border-gray-800 text-gray-300 hover:border-gray-700'
                      }`}
                    >
                      {done
                        ? <CheckCircle2 size={22} className="text-indigo-400 shrink-0" />
                        : <Circle size={22} className="text-gray-600 shrink-0" />
                      }
                      <span className={`text-sm font-medium ${done ? 'line-through text-gray-400' : ''}`}>
                        {activity.name}
                      </span>
                      {done && <span className="ml-auto text-xs text-indigo-400 font-semibold">+1 pt</span>}
                    </button>
                  )
                })
              )}
            </div>
          </>
        ) : (
          <>
            {/* Month navigation */}
            <div className="flex items-center justify-between mb-5">
              <button
                onClick={() => setMonthYear(prev => {
                  const d = new Date(prev.year, prev.month - 1)
                  return { year: d.getFullYear(), month: d.getMonth() }
                })}
                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="text-center">
                <h2 className="font-semibold">{getMonthLabel(monthYear.year, monthYear.month)}</h2>
                <p className="text-xs text-indigo-400">{monthTotalPoints} total points</p>
              </div>
              <button
                onClick={() => setMonthYear(prev => {
                  const d = new Date(prev.year, prev.month + 1)
                  return { year: d.getFullYear(), month: d.getMonth() }
                })}
                disabled={isCurrentMonth}
                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors disabled:opacity-30"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                <div key={d} className="text-center text-xs text-gray-500 py-1">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 mb-6">
              {/* Empty cells for start of month */}
              {Array.from({ length: monthDays[0].getDay() }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {monthDays.map(day => {
                const { done, total } = getDayScore(day)
                const isToday = formatDate(day) === formatDate(currentDate)
                const isFuture = day > currentDate
                const pct = total > 0 ? done / total : 0
                const color = isFuture ? 'bg-gray-800' : pct === 1 ? 'bg-indigo-500' : pct >= 0.5 ? 'bg-indigo-800' : done > 0 ? 'bg-indigo-950' : 'bg-gray-900'

                return (
                  <div
                    key={day.toISOString()}
                    className={`aspect-square rounded-lg flex flex-col items-center justify-center ${color} ${isToday ? 'ring-2 ring-indigo-400' : ''}`}
                  >
                    <span className={`text-xs font-medium ${isFuture ? 'text-gray-600' : 'text-white'}`}>{day.getDate()}</span>
                    {!isFuture && total > 0 && (
                      <span className="text-[9px] text-gray-300 mt-0.5">{done}/{total}</span>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Daily breakdown */}
            <h3 className="text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider">Daily Breakdown</h3>
            <div className="space-y-2">
              {dataLoading ? (
                <div className="text-center py-6 text-gray-500">Loading...</div>
              ) : (
                [...monthDays].reverse().filter(d => d <= currentDate).map(day => {
                  const { done, total } = getDayScore(day)
                  const isToday = formatDate(day) === formatDate(currentDate)
                  return (
                    <div key={day.toISOString()} className={`flex items-center justify-between px-4 py-3 rounded-xl border ${isToday ? 'border-indigo-700 bg-indigo-900/20' : 'border-gray-800 bg-gray-900'}`}>
                      <div>
                        <p className="text-sm font-medium">{day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                        {isToday && <p className="text-xs text-indigo-400">Today</p>}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
                        </div>
                        <span className="text-sm font-semibold text-indigo-400 w-10 text-right">{done}/{total}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
