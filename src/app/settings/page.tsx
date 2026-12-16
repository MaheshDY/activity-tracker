'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { ArrowLeft, Link2, Unlink, User } from 'lucide-react'

export default function SettingsPage() {
  const { user, profile, partner, loading, refreshProfiles } = useAuth()
  const router = useRouter()

  const [partnerEmail, setPartnerEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name)
  }, [profile])

  const saveDisplayName = async () => {
    if (!user || !displayName.trim()) return
    setSaving(true)
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: displayName.trim() })
      .eq('id', user.id)
    setSaving(false)
    if (error) {
      setStatus({ type: 'error', msg: error.message })
    } else {
      await refreshProfiles()
      setStatus({ type: 'success', msg: 'Name updated!' })
    }
  }

  const linkPartner = async () => {
    if (!user || !partnerEmail.trim()) return
    setSaving(true)
    setStatus(null)

    // Look up partner by email via auth.users (need to find their profile)
    // We search profiles by joining — but Supabase doesn't expose auth.users email to client.
    // Workaround: user must enter their partner's USER ID directly (shown in Settings).
    // OR we can allow searching profiles by a "link code" = their user ID prefix.
    const searchId = partnerEmail.trim()

    const { data: partnerProfile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', searchId)
      .single()

    if (error || !partnerProfile) {
      setStatus({ type: 'error', msg: 'Partner not found. Make sure they\'ve logged in at least once and you\'ve entered their User ID correctly.' })
      setSaving(false)
      return
    }

    if (partnerProfile.id === user.id) {
      setStatus({ type: 'error', msg: 'You can\'t link yourself.' })
      setSaving(false)
      return
    }

    // Link both ways
    await Promise.all([
      supabase.from('profiles').update({ partner_id: partnerProfile.id }).eq('id', user.id),
      supabase.from('profiles').update({ partner_id: user.id }).eq('id', partnerProfile.id),
    ])

    await refreshProfiles()
    setStatus({ type: 'success', msg: `Linked with ${partnerProfile.display_name}!` })
    setPartnerEmail('')
    setSaving(false)
  }

  const unlinkPartner = async () => {
    if (!user || !partner) return
    setSaving(true)
    await Promise.all([
      supabase.from('profiles').update({ partner_id: null }).eq('id', user.id),
      supabase.from('profiles').update({ partner_id: null }).eq('id', partner.id),
    ])
    await refreshProfiles()
    setStatus({ type: 'success', msg: 'Unlinked.' })
    setSaving(false)
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button onClick={() => router.push('/dashboard')} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">Settings</h1>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {status && (
          <div className={`px-4 py-3 rounded-xl text-sm border ${status.type === 'success' ? 'bg-green-900/30 border-green-700 text-green-300' : 'bg-red-900/30 border-red-700 text-red-300'}`}>
            {status.msg}
          </div>
        )}

        {/* Display name */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <User size={16} className="text-indigo-400" />
            <h2 className="font-semibold">Your Display Name</h2>
          </div>
          <div className="flex gap-2">
            <input
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              className="flex-1 px-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 text-sm"
              placeholder="Your name"
            />
            <button
              onClick={saveDisplayName}
              disabled={saving}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-sm font-semibold transition-colors"
            >
              Save
            </button>
          </div>
        </div>

        {/* Your User ID — partner needs this */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="font-semibold mb-1">Your User ID</h2>
          <p className="text-xs text-gray-400 mb-3">Share this with your partner — they'll paste it to link accounts</p>
          <div className="flex gap-2 items-center">
            <code className="flex-1 text-xs bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-indigo-300 break-all">{user.id}</code>
            <button
              onClick={() => { navigator.clipboard.writeText(user.id); setStatus({ type: 'success', msg: 'Copied!' }) }}
              className="px-3 py-2.5 bg-gray-700 hover:bg-gray-600 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
            >
              Copy
            </button>
          </div>
        </div>

        {/* Partner link */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Link2 size={16} className="text-rose-400" />
            <h2 className="font-semibold">Partner</h2>
          </div>

          {partner ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 bg-gray-800 rounded-xl px-3 py-3">
                <div className="w-8 h-8 rounded-full bg-rose-600 flex items-center justify-center text-sm font-bold">
                  {partner.display_name[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium">{partner.display_name}</p>
                  <p className="text-xs text-gray-400">Linked ✓</p>
                </div>
              </div>
              <button
                onClick={unlinkPartner}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-900/30 hover:bg-red-900/50 border border-red-800 rounded-xl text-sm text-red-400 font-medium transition-colors"
              >
                <Unlink size={14} /> Unlink partner
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-gray-400">Paste your partner's User ID (from their Settings page)</p>
              <input
                value={partnerEmail}
                onChange={e => setPartnerEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-rose-500 text-sm font-mono"
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              />
              <button
                onClick={linkPartner}
                disabled={saving || !partnerEmail.trim()}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-xl text-sm font-semibold transition-colors"
              >
                {saving ? 'Linking...' : 'Link Partner'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
