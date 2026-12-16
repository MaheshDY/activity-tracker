'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { Link2, Unlink, User, Copy, Check, Mail, Heart, AlertCircle, Clock } from 'lucide-react'

type Invite = {
  id: string
  from_user: string
  to_user: string
  status: string
  created_at: string
  from_profile?: { display_name: string } | null
}

export default function SettingsPage() {
  const { user, profile, partner, loading, refreshProfiles } = useAuth()
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [partnerId, setPartnerId] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pendingInvites, setPendingInvites] = useState<Invite[]>([])  // invites TO me
  const [sentInvite, setSentInvite] = useState<Invite | null>(null)   // invite FROM me

  useEffect(() => { if (!loading && !user) router.push('/login') }, [user, loading, router])
  useEffect(() => { if (profile) setDisplayName(profile.display_name) }, [profile])
  useEffect(() => { if (user) fetchInvites() }, [user])

  const fetchInvites = async () => {
    if (!user) return
    // Invites sent TO me (pending)
    const { data: incoming } = await supabase
      .from('partner_invites')
      .select('*')
      .eq('to_user', user.id)
      .eq('status', 'pending')
    // Enrich with sender names
    const enriched: Invite[] = []
    for (const inv of incoming || []) {
      const { data: fromProf } = await supabase
        .from('profiles').select('display_name').eq('id', inv.from_user).single()
      enriched.push({ ...inv, from_profile: fromProf })
    }
    setPendingInvites(enriched)

    // Invite I sent (pending)
    const { data: sent } = await supabase
      .from('partner_invites')
      .select('*')
      .eq('from_user', user.id)
      .eq('status', 'pending')
      .maybeSingle()
    setSentInvite(sent ?? null)
  }

  const saveName = async () => {
    if (!user || !displayName.trim()) return
    setSaving(true)
    const { error } = await supabase
      .from('profiles').update({ display_name: displayName.trim() }).eq('id', user.id)
    setSaving(false)
    if (error) setStatus({ type: 'error', msg: error.message })
    else { await refreshProfiles(); setStatus({ type: 'success', msg: 'Name saved!' }) }
  }

  const sendInvite = async () => {
    if (!user || !partnerId.trim()) return
    const targetId = partnerId.trim()
    setSaving(true); setStatus(null)

    if (targetId === user.id) {
      setStatus({ type: 'error', msg: "You can't link yourself." })
      setSaving(false); return
    }

    // Check target exists
    const { data: targetProf, error: profErr } = await supabase
      .from('profiles').select('id, display_name').eq('id', targetId).single()
    if (profErr || !targetProf) {
      setStatus({ type: 'error', msg: 'User not found. Check the User ID.' })
      setSaving(false); return
    }

    // Cancel any previous pending invite from me first
    await supabase.from('partner_invites').delete()
      .eq('from_user', user.id).eq('status', 'pending')

    const { error } = await supabase.from('partner_invites').insert({
      from_user: user.id,
      to_user: targetId,
    })
    setSaving(false)
    if (error) {
      setStatus({ type: 'error', msg: error.message })
    } else {
      setStatus({ type: 'success', msg: `Invite sent to ${targetProf.display_name}! Ask them to open Settings to accept.` })
      setPartnerId('')
      await fetchInvites()
    }
  }

  const acceptInvite = async (inviteId: string) => {
    setSaving(true); setStatus(null)
    const { error } = await supabase.rpc('accept_partner_invite', { invite_id: inviteId })
    setSaving(false)
    if (error) {
      setStatus({ type: 'error', msg: error.message })
    } else {
      setStatus({ type: 'success', msg: 'Partner linked! 🎉' })
      await refreshProfiles()
      await fetchInvites()
    }
  }

  const declineInvite = async (inviteId: string) => {
    await supabase.from('partner_invites').update({ status: 'declined' }).eq('id', inviteId)
    await fetchInvites()
  }

  const cancelSentInvite = async () => {
    if (!sentInvite) return
    await supabase.from('partner_invites').delete().eq('id', sentInvite.id)
    setSentInvite(null)
    setStatus({ type: 'success', msg: 'Invite cancelled.' })
  }

  const unlink = async () => {
    if (!user || !partner) return
    setSaving(true)
    const { error } = await supabase.rpc('unlink_partner')
    setSaving(false)
    if (error) setStatus({ type: 'error', msg: error.message })
    else { await refreshProfiles(); setStatus({ type: 'success', msg: 'Unlinked.' }) }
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
            <div className={`flex items-start gap-2 px-4 py-3 rounded-xl text-sm font-medium border
              ${status.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-600'}`}>
              {status.type === 'error' && <AlertCircle size={16} className="shrink-0 mt-0.5" />}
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
                onKeyDown={e => e.key === 'Enter' && saveName()}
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
            <p className="text-xs text-gray-400 mb-3">Share this with your partner — they paste it to send you an invite</p>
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

          {/* partner section */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Link2 size={16} className="text-pink-500" />
              <h2 className="font-bold text-gray-900">Partner</h2>
            </div>

            {partner ? (
              /* already linked */
              <div className="space-y-3">
                <div className="flex items-center gap-3 bg-pink-50 rounded-xl px-4 py-3">
                  <div className="w-9 h-9 rounded-full bg-pink-500 flex items-center justify-center text-white font-black text-sm">
                    {partner.display_name[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900 text-sm">{partner.display_name}</p>
                    <p className="text-xs text-pink-500 flex items-center gap-1"><Heart size={10} /> Linked</p>
                  </div>
                </div>
                <button onClick={unlink} disabled={saving}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl text-sm font-semibold text-red-500 transition-colors disabled:opacity-50">
                  <Unlink size={14} /> Unlink partner
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* pending invites TO me */}
                {pendingInvites.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Partner requests</p>
                    {pendingInvites.map(inv => (
                      <div key={inv.id} className="flex items-center gap-3 bg-purple-50 border border-purple-100 rounded-xl px-4 py-3">
                        <div className="w-8 h-8 rounded-full bg-purple-200 flex items-center justify-center text-purple-700 font-bold text-sm shrink-0">
                          {(inv.from_profile?.display_name || '?')[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {inv.from_profile?.display_name || 'Someone'}
                          </p>
                          <p className="text-xs text-gray-400">wants to link with you</p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button onClick={() => acceptInvite(inv.id)} disabled={saving}
                            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
                            Accept
                          </button>
                          <button onClick={() => declineInvite(inv.id)} disabled={saving}
                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-500 text-xs font-semibold rounded-lg transition-colors">
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* sent invite status */}
                {sentInvite && (
                  <div className="flex items-center gap-3 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                    <Clock size={16} className="text-amber-500 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-800">Invite sent — waiting for acceptance</p>
                      <p className="text-xs text-gray-400">Ask your partner to open Settings to accept</p>
                    </div>
                    <button onClick={cancelSentInvite}
                      className="text-xs text-gray-400 hover:text-red-500 transition-colors whitespace-nowrap">
                      Cancel
                    </button>
                  </div>
                )}

                {/* send invite form */}
                {!sentInvite && (
                  <>
                    <div>
                      <p className="text-xs text-gray-400 mb-2">Paste your partner's User ID (from their Settings page) to send them a link request</p>
                      <input value={partnerId} onChange={e => setPartnerId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 focus:outline-none focus:border-pink-400 focus:ring-2 focus:ring-pink-100 text-sm font-mono"
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
                    </div>
                    <button onClick={sendInvite} disabled={saving || !partnerId.trim()}
                      className="w-full py-2.5 bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2">
                      <Mail size={15} />
                      {saving ? 'Sending…' : 'Send partner request'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
