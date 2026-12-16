'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import { supabase, Activity } from '@/lib/supabase'
import { Plus, Pencil, Trash2, Check, X, AlertCircle } from 'lucide-react'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const CATEGORIES = ['Fitness', 'Learning', 'Wellness', 'Other']
const CAT_COLORS: Record<string, string> = {
  Fitness: 'bg-violet-100 text-violet-700',
  Learning: 'bg-emerald-100 text-emerald-700',
  Wellness: 'bg-amber-100 text-amber-700',
  Other: 'bg-pink-100 text-pink-700',
}

type Editing = { id?: string; name: string; frequency: 'daily' | 'weekly'; days_of_week: number[]; points: number; category: string }

export default function ActivitiesPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [activities, setActivities] = useState<Activity[]>([])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { if (!loading && !user) router.push('/login') }, [user, loading, router])
  useEffect(() => { if (user) fetch() }, [user])

  const fetch = async () => {
    const { data, error } = await supabase.from('activities').select('*')
      .eq('user_id', user!.id).eq('is_active', true).order('created_at')
    if (error) setError(`Could not load activities: ${error.message}`)
    else setActivities(data || [])
  }

  const blank = (): Editing => ({ name: '', frequency: 'daily', days_of_week: [], points: 1, category: 'Other' })
  const startEdit = (a: Activity) => setEditing({ id: a.id, name: a.name, frequency: a.frequency, days_of_week: a.days_of_week || [], points: a.points || 1, category: a.category || 'Other' })
  const cancel = () => { setEditing(null); setError(null) }

  const save = async () => {
    if (!editing?.name.trim()) return
    setSaving(true); setError(null)
    const payload = {
      user_id: user!.id, name: editing.name.trim(), frequency: editing.frequency,
      days_of_week: editing.frequency === 'weekly' ? editing.days_of_week : null,
      points: editing.points, category: editing.category, is_active: true,
    }
    const res = editing.id
      ? await supabase.from('activities').update(payload).eq('id', editing.id)
      : await supabase.from('activities').insert(payload)
    setSaving(false)
    if (res.error) { setError(`Could not save: ${res.error.message}`); return }
    setEditing(null); fetch()
  }

  const del = async (id: string) => {
    const { error } = await supabase.from('activities').update({ is_active: false }).eq('id', id)
    if (error) { setError(`Could not delete: ${error.message}`); return }
    setActivities(prev => prev.filter(a => a.id !== id))
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <div className="lg:pl-56 pb-20 lg:pb-0">
        <div className="bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-gray-900">My Activities</h1>
            <p className="text-sm text-gray-400">{activities.length} active activities</p>
          </div>
          <button onClick={() => { setEditing(blank()); setError(null) }}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-bold transition-colors">
            <Plus size={16} /> Add activity
          </button>
        </div>

        <div className="p-5 max-w-2xl space-y-4">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />{error}
            </div>
          )}

          {/* inline form */}
          {editing && (
            <div className="bg-white rounded-2xl border border-purple-200 p-5 space-y-4 shadow-sm">
              <h3 className="font-bold text-gray-900">{editing.id ? 'Edit Activity' : 'New Activity'}</h3>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Name</label>
                <input autoFocus value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Wake up at 5am"
                  onKeyDown={e => e.key === 'Enter' && save()}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 text-sm" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Points</label>
                  <input type="number" min={1} max={100} value={editing.points}
                    onChange={e => setEditing({ ...editing, points: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Category</label>
                  <select value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-purple-400 text-sm">
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Frequency</label>
                <div className="flex gap-2">
                  {(['daily', 'weekly'] as const).map(f => (
                    <button key={f} onClick={() => setEditing({ ...editing, frequency: f })}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize transition-colors
                        ${editing.frequency === f ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {editing.frequency === 'weekly' && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Days</label>
                  <div className="flex gap-1.5">
                    {DAY_LABELS.map((label, i) => (
                      <button key={i}
                        onClick={() => setEditing({ ...editing, days_of_week: editing.days_of_week.includes(i) ? editing.days_of_week.filter(d => d !== i) : [...editing.days_of_week, i] })}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors
                          ${editing.days_of_week.includes(i) ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving || !editing.name.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-colors">
                  <Check size={16} />{saving ? 'Saving…' : 'Save'}
                </button>
                <button onClick={cancel}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-semibold text-gray-600 transition-colors">
                  <X size={16} />
                </button>
              </div>
            </div>
          )}

          {/* list */}
          {activities.length === 0 && !editing ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
              <p className="text-4xl mb-3">📋</p>
              <p className="font-bold text-gray-700">No activities yet</p>
              <p className="text-sm text-gray-400 mt-1">Click "Add activity" to get started</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
              {activities.map((a, i) => {
                const catCls = CAT_COLORS[a.category || 'Other'] ?? CAT_COLORS.Other
                return (
                  <div key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="w-7 h-7 rounded-full bg-purple-100 flex items-center justify-center text-purple-700 font-bold text-xs shrink-0">{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-900">{a.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${catCls}`}>{a.category || 'Other'}</span>
                        <span className="text-[10px] text-gray-400">{a.points || 1} pts · {a.frequency === 'weekly' && a.days_of_week ? a.days_of_week.map(d => DAY_LABELS[d]).join(', ') : 'Daily'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => startEdit(a)} className="p-2 rounded-lg text-gray-300 hover:text-purple-500 hover:bg-purple-50 transition-colors"><Pencil size={15} /></button>
                      <button onClick={() => del(a.id)} className="p-2 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"><Trash2 size={15} /></button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
