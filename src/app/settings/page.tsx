'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { Link2, Unlink, User, Copy, Check } from 'lucide-react'

export default function SettingsPage() {
  const { user, profile, partner, loading, refreshProfiles } = useAuth()
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [partnerId, setPartnerId] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => { if (!loading && !user) router.push('/login') }, [user, loading, router])
  useEffect(() => { if (profile) setDisplayName(profile.display_name) }, [profile])

  const saveName = async () => {
    if (!user || !displayName.trim()) return
    setSaving(true)
    const { error } = await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', user.id)
    setSaving(false)
    if (error) setStatus({ type: 'error', msg: error.message })
    else { await refreshProfiles(); setStatus({ type: 'success', msg: 'Name saved!' }) }
  }

  const linkPartner = async () => {
    if (!user || !partnerId.trim()) return
    setSaving(true); setStatus(null)
    const { data: p, error } = await supabase.from('profiles').select('*').eq('id', partnerId.trim()).single()
    if (error || !p) { setStatus({ type: 'error', msg: 'Partner not found. Check the User ID.' }); setSaving(false); return }
    if (p.id === user.id) { setStatus({ type: 'error', msg: "Can't link yourself." }); setSaving(false); return }
    await Promise.all([
      supabase.from('profiles').update({ partner_id: p.id }).eq('id', user.id),
      supabase.from('profiles').update({ partner_id: user.id }).eq('id', p.id),
    ])
    await refreshProfiles()
    setStatus({ type: 'success', msg: `Linked with ${p.display_name}! 🎉` })
    setPartnerId(''); setSaving(false)
  }

  const unlink = async () => {
    if (!user || !partner) return
    setSaving(true)
    await Promise.all([
      supabase.from('profiles').update({ partner_id: null }).eq('id', user.id),
      supabase.from('profiles').update({ partner_id: null }).eq('id', partner.id),
    ])
    await refreshProfiles(); setStatus({ type: 'success', msg: 'Unlinked.' }); setSaving(false)
  }

  const copyId = () => {
    if (!user) return
    navigator.clipboard.writeText(user.id)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <div className="lg:pl-56 pb-20 lg:pb-0">
        <div className="bg-white border-b border-gray-100 px-5 py-4">
          <h1 className="text-2xl font-black text-gray-900">Settings</h1>
          <p className="text-sm text-gray-400">Manage your profile and partner link</p>
        </div>

        <div className="p-5 max-w-lg space-y-5">
          {status && (
            <div className={`px-4 py-3 rounded-xl text-sm font-medium border
              ${status.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-600'}`}>
              {status.msg}
            </div>
          )}

          {/* display name */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <User size={16} className="text-purple-500" />
              <h2 className="font-bold text-gray-900">Your display name</h2>
            </div>
            <div className="flex gap-2">
              <input value={displayName} onChange={e => setDisplayName(e.target.value)}
                className="flex-1 px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 text-sm"
                placeholder="Your name" />
              <button onClick={saveName} disabled={saving}
                className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-colors">
                Save
              </button>
            </div>
          </div>

          {/* your user ID */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-1">Your User ID</h2>
            <p className="text-xs text-gray-400 mb-3">Share this with your partner — they paste it to link accounts</p>
            <div className="flex gap-2 items-center">
              <code className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-purple-700 break-all font-mono">
                {user.id}
              </code>
              <button onClick={copyId}
                className="px-3 py-2.5 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-semibold text-gray-600 transition-colors flex items-center gap-1 whitespace-nowrap">
                {copied ? <><Check size={12} className="text-green-500" /> Copied!</> : <><Copy size={12} /> Copy</>}
              </button>
            </div>
          </div>

          {/* partner */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Link2 size={16} className="text-pink-500" />
              <h2 className="font-bold text-gray-900">Partner</h2>
            </div>

            {partner ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 bg-pink-50 rounded-xl px-4 py-3">
                  <div className="w-9 h-9 rounded-full bg-pink-500 flex items-center justify-center text-white font-bold">
                    {partner.display_name[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{partner.display_name}</p>
                    <p className="text-xs text-pink-500">Linked ✓</p>
                  </div>
                </div>
                <button onClick={unlink} disabled={saving}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl text-sm font-semibold text-red-500 transition-colors">
                  <Unlink size={14} /> Unlink partner
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-gray-400">Paste your partner's User ID (from their Settings page)</p>
                <input value={partnerId} onChange={e => setPartnerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-pink-400 focus:ring-2 focus:ring-pink-100 text-sm font-mono"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
                <button onClick={linkPartner} disabled={saving || !partnerId.trim()}
                  className="w-full py-2.5 bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-colors">
                  {saving ? 'Linking…' : 'Link Partner 💜'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
