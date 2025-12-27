import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { Send, Loader2, Camera, MessageCircle, CheckCircle2, XCircle, Utensils, Car, ShoppingBag, Film, Heart, Lightbulb, BookOpen, Plane, Home, Package } from 'lucide-react'

interface Message {
    id: string
    role: 'user' | 'system'
    content: string
    created_at: string
    expense_data?: any
    type?: 'text' | 'receipt'
}

const categoryIcons: Record<string, typeof Utensils> = {
    'Food': Utensils,
    'Transport': Car,
    'Shopping': ShoppingBag,
    'Entertainment': Film,
    'Health': Heart,
    'Utilities': Lightbulb,
    'Education': BookOpen,
    'Travel': Plane,
    'Rent': Home,
    'Other': Package
}

export default function Chat() {
    const [input, setInput] = useState('')
    const [messages, setMessages] = useState<Message[]>([])
    const [loading, setLoading] = useState(false)
    const [uploading, setUploading] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    useEffect(scrollToBottom, [messages])

    useEffect(() => {
        loadHistory()
    }, [])

    const loadHistory = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data: msgs } = await supabase
            .from('expense_messages')
            .select('*')
            .order('created_at', { ascending: true })
            .limit(50)

        if (msgs) {
            setMessages(msgs.map(m => ({
                id: m.id,
                role: 'user',
                content: m.raw_text,
                created_at: m.created_at
            })))
        }
    }

    const sendMessage = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!input.trim() || loading) return

        const text = input
        setInput('')
        setLoading(true)

        const tempId = Date.now().toString()
        setMessages(prev => [...prev, {
            id: tempId,
            role: 'user',
            content: text,
            created_at: new Date().toISOString()
        }])

        try {
            const { data: { session } } = await supabase.auth.getSession()

            const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/parse-expense`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify({ message_text: text })
            })

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}))
                throw new Error(errorData.error || `Server Error: ${response.status}`)
            }

            const data = await response.json()

            setMessages(prev => [...prev, {
                id: `sys-${Date.now()}`,
                role: 'system',
                content: `Expense saved successfully`,
                created_at: new Date().toISOString(),
                expense_data: data
            }])

        } catch (error: any) {
            console.error(error)
            setMessages(prev => [...prev, {
                id: `err-${Date.now()}`,
                role: 'system',
                content: error.message,
                created_at: new Date().toISOString()
            }])
        } finally {
            setLoading(false)
        }
    }

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setUploading(true)

        const previewUrl = URL.createObjectURL(file)
        setMessages(prev => [...prev, {
            id: `upload-${Date.now()}`,
            role: 'user',
            content: previewUrl,
            created_at: new Date().toISOString(),
            type: 'receipt'
        }])

        try {
            const { data: { session } } = await supabase.auth.getSession()

            const formData = new FormData()
            formData.append('receipt', file)

            const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scan-receipt`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: formData
            })

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}))
                throw new Error(errorData.error || 'Failed to scan receipt')
            }

            const data = await response.json()

            setMessages(prev => [...prev, {
                id: `receipt-${Date.now()}`,
                role: 'system',
                content: data.extracted
                    ? `Receipt scanned successfully`
                    : 'Receipt uploaded (extraction pending)',
                created_at: new Date().toISOString(),
                expense_data: data.extracted
            }])

        } catch (error: any) {
            console.error(error)
            setMessages(prev => [...prev, {
                id: `err-${Date.now()}`,
                role: 'system',
                content: error.message,
                created_at: new Date().toISOString()
            }])
        } finally {
            setUploading(false)
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
        }
    }

    const formatTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const getCategoryIcon = (categoryId: string) => {
        const Icon = categoryIcons[categoryId] || Package
        return Icon
    }

    return (
        <div className="flex flex-col h-full">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-center text-text-secondary px-4">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-6">
                            <MessageCircle className="w-10 h-10 text-primary" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2 text-text-primary">Start tracking expenses</h3>
                        <p className="max-w-sm text-text-muted">Type something like "Spent 200 on lunch" or upload a receipt photo to get started</p>
                    </div>
                )}

                {messages.map((msg) => (
                    <div
                        key={msg.id}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
                    >
                        <div className="max-w-[85%]">
                            {msg.type === 'receipt' ? (
                                <div className="rounded-2xl overflow-hidden shadow-lg border border-border">
                                    <img
                                        src={msg.content}
                                        alt="Receipt"
                                        className="max-w-xs max-h-64 object-cover"
                                    />
                                </div>
                            ) : (
                                <div className={`px-4 py-3 rounded-2xl ${msg.role === 'user'
                                    ? 'bg-primary text-white rounded-br-md'
                                    : 'glass-card rounded-bl-md'
                                    }`}>
                                    <div className="flex items-center gap-2">
                                        {msg.role === 'system' && msg.expense_data && (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                                        )}
                                        {msg.role === 'system' && !msg.expense_data && msg.content !== 'Receipt uploaded (extraction pending)' && msg.content !== 'Receipt scanned successfully' && (
                                            <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                                        )}
                                        <p className="text-sm sm:text-base">{msg.content}</p>
                                    </div>

                                    {msg.expense_data && (
                                        <div className={`mt-3 p-3 rounded-xl ${msg.role === 'user'
                                            ? 'bg-white/10'
                                            : 'bg-surface-elevated'
                                            }`}>
                                            <div className="flex items-center gap-3 mb-2">
                                                {(() => {
                                                    const Icon = getCategoryIcon(msg.expense_data.category_id)
                                                    return (
                                                        <div className="icon-box icon-box-primary">
                                                            <Icon className="w-5 h-5" />
                                                        </div>
                                                    )
                                                })()}
                                                <div>
                                                    <div className="font-bold text-lg">
                                                        ₹{msg.expense_data.amount}
                                                    </div>
                                                    <div className="text-xs opacity-70">
                                                        {msg.expense_data.expense_date}
                                                    </div>
                                                </div>
                                            </div>
                                            {msg.expense_data.notes && (
                                                <p className="text-xs opacity-80 mt-1">
                                                    {msg.expense_data.notes}
                                                </p>
                                            )}
                                            <div className="flex items-center gap-2 mt-2 text-xs opacity-60">
                                                <span>{msg.expense_data.payment_method}</span>
                                                <span className="w-1 h-1 rounded-full bg-current" />
                                                <span>{(msg.expense_data.confidence * 100).toFixed(0)}% confidence</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className={`text-xs text-text-muted mt-1.5 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                                {formatTime(msg.created_at)}
                            </div>
                        </div>
                    </div>
                ))}

                {(loading || uploading) && (
                    <div className="flex justify-start animate-fade-in">
                        <div className="glass-card px-4 py-3 rounded-2xl rounded-bl-md">
                            <div className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                                <span className="text-sm text-text-secondary">
                                    {uploading ? 'Scanning receipt...' : 'Processing...'}
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-border bg-surface-elevated/80 backdrop-blur-2xl">
                <form onSubmit={sendMessage} className="flex gap-3">
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        accept="image/*"
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="btn-secondary p-3 disabled:opacity-50"
                    >
                        <Camera className="w-5 h-5" />
                    </button>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Spent 500 on dinner..."
                        className="input-field flex-1"
                        disabled={loading || uploading}
                    />
                    <button
                        type="submit"
                        disabled={loading || uploading || !input.trim()}
                        className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                        <span className="hidden sm:inline">Send</span>
                    </button>
                </form>
            </div>
        </div>
    )
}
