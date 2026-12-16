'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Lock } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false) }
    else router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl overflow-hidden flex min-h-[560px]">

        {/* ── left: gradient hero ── */}
        <div className="hidden md:flex flex-col justify-between w-1/2 p-10 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 40%, #ec4899 70%, #f97316 100%)' }}>
          {/* floating icons */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[
              { emoji: '🏋️', top: '18%', left: '12%', size: 'text-4xl', rotate: '-12deg' },
              { emoji: '📖', top: '14%', left: '58%', size: 'text-3xl', rotate: '8deg' },
              { emoji: '🌱', top: '28%', left: '72%', size: 'text-3xl', rotate: '-6deg' },
              { emoji: '💧', top: '44%', left: '65%', size: 'text-3xl', rotate: '10deg' },
              { emoji: '⭐', top: '62%', left: '8%', size: 'text-3xl', rotate: '-8deg' },
              { emoji: '💜', top: '75%', left: '72%', size: 'text-2xl', rotate: '12deg' },
            ].map((icon, i) => (
              <div key={i} className={`absolute ${icon.size} opacity-90`}
                style={{ top: icon.top, left: icon.left, transform: `rotate(${icon.rotate})` }}>
                {icon.emoji}
              </div>
            ))}
          </div>

          {/* checklist illustration */}
          <div className="relative z-10 mt-8 flex justify-center">
            <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-5 w-48">
              {['Wake up 5am', 'Gym', 'Study', 'Sleep 10pm'].map((item, i) => (
                <div key={i} className="flex items-center gap-2 mb-2">
                  <div className={`w-5 h-5 rounded flex items-center justify-center text-xs
                    ${i < 2 ? 'bg-white text-purple-600' : 'border-2 border-white/60'}`}>
                    {i < 2 ? '✓' : ''}
                  </div>
                  <span className="text-white text-xs font-medium">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10">
            <h2 className="text-white text-4xl font-black leading-tight mb-2">
              Small steps.<br />Big wins.<br />Together.
            </h2>
            <p className="text-white/70 text-sm">Track your daily goals as a couple.</p>
          </div>
        </div>

        {/* ── right: form ── */}
        <div className="flex-1 flex flex-col justify-center px-8 md:px-12 py-10">
          {/* logo */}
          <div className="flex items-center gap-2 mb-8">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-purple-600 flex items-center justify-center">
                <span className="text-white text-lg">✓</span>
              </div>
              <div className="absolute -right-1 -bottom-1 w-5 h-5 rounded-lg bg-pink-400 flex items-center justify-center">
                <span className="text-white text-[10px]">✓</span>
              </div>
            </div>
            <span className="font-bold text-gray-900 text-lg">Activity Tracker</span>
          </div>

          <h1 className="text-3xl font-black text-gray-900 mb-1">Welcome back!</h1>
          <p className="text-gray-500 text-sm mb-8">Sign in to your shared activity tracker.</p>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email address</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-11 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all text-sm"
                />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>
            )}

            <button type="submit" disabled={loading}
              className="w-full py-3.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white font-bold rounded-xl transition-colors text-sm flex items-center justify-center gap-2">
              {loading ? 'Signing in…' : <>Sign in <span>→</span></>}
            </button>
          </form>

          <div className="flex items-center justify-center gap-2 mt-6 text-gray-400 text-xs">
            <Lock size={12} />
            <span>Private to you and your partner</span>
          </div>
        </div>
      </div>
    </div>
  )
}
