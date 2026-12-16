'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase, Activity } from '@/lib/supabase'
import { Plus, Pencil, Trash2, ArrowLeft, Check, X, AlertCircle } from 'lucide-react'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type EditingActivity = {
  id?: string
  name: string
  frequency: 'daily' | 'weekly'
  days_of_week: number[]
}

export default function ActivitiesPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  const [activities, setActivities] = useState<Activity[]>([])
  const [editing, setEditing] = useState<EditingActivity | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  useEffect(() => {
    if (user) fetchActivities()
  }, [user])

  const fetchActivities = async () => {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .eq('user_id', user!.id)
      .eq('is_active', true)
      .order('created_at')
    if (error) setError(error.message)
    else setActivities(data || [])
  }

  const startNew = () => { setEditing({ name: '', frequency: 'daily', days_of_week: [] }); setError(null) }
  const startEdit = (a: Activity) => { setEditing({ id: a.id, name: a.name, frequency: a.frequency, days_of_week: a.days_of_week || [] }); setError(null) }
  const cancelEdit = () => { setEditing(null); setError(null) }

  const saveActivity = async () => {
    if (!editing || !editing.name.trim()) return
    setSaving(true)
    setError(null)

    const payload = {
      user_id: user!.id,
      name: editing.name.trim(),
      frequency: editing.frequency,
      days_of_week: editing.frequency === 'weekly' ? editing.days_of_week : null,
      is_active: true,
    }

    let err
    if (editing.id) {
      const res = await supabase.from('activities').update(payload).eq('id', editing.id)
      err = res.error
    } else {
      const res = await supabase.from('activities').insert(payload)
      err = res.error
    }

    setSaving(false)
    if (err) {
      setError(err.message)
      return
    }
    setEditing(null)
    fetchActivities()
  }

  const deleteActivity = async (id: string) => {
    const { error } = await supabase.from('activities').update({ is_active: false }).eq('id', id)
    if (!error) setActivities(prev => prev.filter(a => a.id !== id))
  }

  const toggleDay = (day: number) => {
    if (!editing) return
    const days = editing.days_of_week.includes(day)
      ? editing.days_of_week.filter(d => d !== day)
      : [...editing.days_of_week, day]
    setEditing({ ...editing, days_of_week: days })
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button onClick={() => router.push('/dashboard')} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-lg">My Activities</h1>
            <p className="text-xs text-gray-400">{activities.length} active</p>
          </div>
          <button
            onClick={startNew}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus size={16} /> Add
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-5 space-y-3">
        {error && (
          <div className="flex items-start gap-2 bg-red-900/30 border border-red-700 rounded-xl px-4 py-3 text-sm text-red-300">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {editing && (
          <div className="bg-gray-900 border border-indigo-700/60 rounded-2xl p-4 space-y-4">
            <h3 className="text-sm font-semibold text-indigo-300">{editing.id ? 'Edit Activity' : 'New Activity'}</h3>

            <input
              autoFocus
              type="text"
              value={editing.name}
              onChange={e => setEditing({ ...editing, name: e.target.value })}
              placeholder="Activity name (e.g. Wake up at 5am)"
              className="w-full px-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 text-sm"
              onKeyDown={e => { if (e.key === 'Enter') saveActivity() }}
            />

            <div>
              <p className="text-xs text-gray-400 mb-2">Frequency</p>
              <div className="flex gap-2">
                {(['daily', 'weekly'] as const).map(f => (
                  <button key={f} onClick={() => setEditing({ ...editing, frequency: f })}
                    className={`px-4 py-1.5 rounded-lg text-sm capitalize transition-colors ${editing.frequency === f ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {editing.frequency === 'weekly' && (
              <div>
                <p className="text-xs text-gray-400 mb-2">Days</p>
                <div className="flex gap-1">
                  {DAY_LABELS.map((label, i) => (
                    <button key={i} onClick={() => toggleDay(i)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${editing.days_of_week.includes(i) ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button onClick={saveActivity} disabled={saving || !editing.name.trim()}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-sm font-semibold transition-colors">
                <Check size={16} /> {saving ? 'Saving...' : 'Save'}
              </button>
              <button onClick={cancelEdit}
                className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm font-semibold text-gray-300 transition-colors">
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {activities.length === 0 && !editing ? (
          <div className="text-center py-16 text-gray-500">
            <p className="text-4xl mb-3">📋</p>
            <p className="font-medium text-gray-300">No activities yet</p>
            <p className="text-sm mt-1">Tap "Add" to create your first activity</p>
          </div>
        ) : (
          activities.map((activity, i) => (
            <div key={activity.id}
              className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3.5 flex items-center gap-3 hover:border-gray-700 transition-colors">
              <div className="w-6 h-6 rounded-full bg-indigo-900 border border-indigo-700 flex items-center justify-center text-xs font-bold text-indigo-300 shrink-0">
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">{activity.name}</p>
                <p className="text-xs text-gray-500 mt-0.5 capitalize">
                  {activity.frequency === 'weekly' && activity.days_of_week
                    ? activity.days_of_week.map(d => DAY_LABELS[d]).join(', ')
                    : 'Every day'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => startEdit(activity)}
                  className="p-2 rounded-lg text-gray-500 hover:text-indigo-400 hover:bg-gray-800 transition-colors">
                  <Pencil size={15} />
                </button>
                <button onClick={() => deleteActivity(activity.id)}
                  className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-gray-800 transition-colors">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  )
}
