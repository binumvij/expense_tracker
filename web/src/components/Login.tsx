import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Loader2, Mail, Lock, LogIn, UserPlus, Wallet, ArrowRight, ArrowLeft, KeyRound } from 'lucide-react'

type AuthMode = 'login' | 'signup' | 'forgot'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)
    const [mode, setMode] = useState<AuthMode>('login')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)
        setSuccess(null)

        try {
            if (mode === 'forgot') {
                const { error } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/reset-password`,
                })
                if (error) throw error
                setSuccess('Password reset link sent! Check your email.')
            } else if (mode === 'signup') {
                const { error } = await supabase.auth.signUp({ email, password })
                if (error) throw error
                setSuccess('Check your email for the confirmation link!')
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password })
                if (error) throw error
            }
        } catch (err: any) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const switchMode = (newMode: AuthMode) => {
        setMode(newMode)
        setError(null)
        setSuccess(null)
    }

    const getTitle = () => {
        switch (mode) {
            case 'signup': return 'Create Account'
            case 'forgot': return 'Reset Password'
            default: return 'Welcome Back'
        }
    }

    const getSubtitle = () => {
        switch (mode) {
            case 'forgot': return "Enter your email and we'll send you a reset link"
            default: return 'Smart expense tracking powered by AI'
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-surface p-4">
            {/* Background effects */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px]" />
                <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px]" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[150px]" />
            </div>

            <div className="relative w-full max-w-md animate-fade-in">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-accent mb-6 shadow-2xl shadow-primary/25 animate-pulse-glow">
                        {mode === 'forgot' ? (
                            <KeyRound className="w-10 h-10 text-white" />
                        ) : (
                            <Wallet className="w-10 h-10 text-white" />
                        )}
                    </div>
                    <h1 className="text-3xl font-bold text-text-primary mb-2">
                        {mode === 'forgot' ? 'Forgot Password?' : 'ExpenseAI'}
                    </h1>
                    <p className="text-text-secondary">{getSubtitle()}</p>
                </div>

                {/* Card */}
                <div className="glass-card p-8">
                    <h2 className="text-2xl font-bold text-text-primary mb-6 text-center">
                        {getTitle()}
                    </h2>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label className="block text-sm font-medium text-text-secondary mb-2">
                                Email
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted" />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    className="input-field pl-12"
                                    required
                                />
                            </div>
                        </div>

                        {mode !== 'forgot' && (
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-2">
                                    Password
                                </label>
                                <div className="relative">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted" />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Enter your password"
                                        className="input-field pl-12"
                                        required
                                        minLength={6}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Forgot Password Link - only show on login */}
                        {mode === 'login' && (
                            <div className="text-right">
                                <button
                                    type="button"
                                    onClick={() => switchMode('forgot')}
                                    className="text-sm text-primary hover:text-primary-light transition-colors"
                                >
                                    Forgot password?
                                </button>
                            </div>
                        )}

                        {error && (
                            <div className="p-3 rounded-xl text-sm bg-red-500/10 border border-red-500/20 text-red-400">
                                {error}
                            </div>
                        )}

                        {success && (
                            <div className="p-3 rounded-xl text-sm bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                                {success}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full btn-primary py-3 flex items-center justify-center gap-2 text-base disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : mode === 'signup' ? (
                                <>
                                    <UserPlus className="w-5 h-5" />
                                    Create Account
                                </>
                            ) : mode === 'forgot' ? (
                                <>
                                    <Mail className="w-5 h-5" />
                                    Send Reset Link
                                </>
                            ) : (
                                <>
                                    <LogIn className="w-5 h-5" />
                                    Sign In
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center space-y-3">
                        {mode === 'forgot' ? (
                            <button
                                onClick={() => switchMode('login')}
                                className="text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-2 group"
                            >
                                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                                Back to Sign In
                            </button>
                        ) : (
                            <button
                                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                                className="text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-1 group"
                            >
                                {mode === 'signup'
                                    ? 'Already have an account?'
                                    : "Don't have an account?"
                                }
                                <span className="text-primary font-medium ml-1 group-hover:underline">
                                    {mode === 'signup' ? 'Sign In' : 'Sign Up'}
                                </span>
                                <ArrowRight className="w-4 h-4 text-primary opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-text-muted text-sm mt-8">
                    Powered by AI • Your data stays private
                </p>
            </div>
        </div>
    )
}
