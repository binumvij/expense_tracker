import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import {
    Plus,
    Trash2,
    Edit2,
    Calendar,
    RefreshCw,
    Loader2,
    Check,
    X,
    Clock,
    CalendarDays,
    CalendarRange,
    CalendarCheck
} from 'lucide-react'

interface RecurringExpense {
    id: string
    name: string
    amount: number
    currency: string
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
    next_due_date: string
    payment_method: string
    is_active: boolean
    categories: { name: string } | null
}

const frequencyLabels: Record<string, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly'
}

const frequencyIcons: Record<string, typeof Clock> = {
    daily: Clock,
    weekly: CalendarDays,
    monthly: CalendarRange,
    yearly: CalendarCheck
}

export default function RecurringExpenses() {
    const [expenses, setExpenses] = useState<RecurringExpense[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [categories, setCategories] = useState<{ id: string; name: string }[]>([])

    const [form, setForm] = useState({
        name: '',
        amount: '',
        frequency: 'monthly',
        category_id: '',
        payment_method: 'UPI',
        next_due_date: new Date().toISOString().split('T')[0]
    })

    useEffect(() => {
        fetchData()
    }, [])

    const fetchData = async () => {
        setLoading(true)

        const [expensesRes, categoriesRes] = await Promise.all([
            supabase.from('recurring_expenses').select('*, categories(name)').order('next_due_date'),
            supabase.from('categories').select('id, name')
        ])

        if (expensesRes.data) setExpenses(expensesRes.data)
        if (categoriesRes.data) setCategories(categoriesRes.data)

        setLoading(false)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const expenseData = {
            user_id: user.id,
            name: form.name,
            amount: parseFloat(form.amount),
            currency: 'INR',
            frequency: form.frequency,
            category_id: form.category_id || null,
            payment_method: form.payment_method,
            next_due_date: form.next_due_date,
            is_active: true
        }

        if (editingId) {
            await supabase.from('recurring_expenses').update(expenseData).eq('id', editingId)
        } else {
            await supabase.from('recurring_expenses').insert(expenseData)
        }

        setForm({
            name: '',
            amount: '',
            frequency: 'monthly',
            category_id: '',
            payment_method: 'UPI',
            next_due_date: new Date().toISOString().split('T')[0]
        })
        setShowForm(false)
        setEditingId(null)
        fetchData()
    }

    const handleEdit = (expense: RecurringExpense) => {
        setForm({
            name: expense.name,
            amount: expense.amount.toString(),
            frequency: expense.frequency,
            category_id: '',
            payment_method: expense.payment_method || 'UPI',
            next_due_date: expense.next_due_date
        })
        setEditingId(expense.id)
        setShowForm(true)
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this recurring expense?')) return
        await supabase.from('recurring_expenses').delete().eq('id', id)
        fetchData()
    }

    const toggleActive = async (id: string, currentState: boolean) => {
        await supabase.from('recurring_expenses').update({ is_active: !currentState }).eq('id', id)
        fetchData()
    }

    const getDaysUntilDue = (dueDate: string) => {
        const due = new Date(dueDate)
        const today = new Date()
        const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        return diff
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="p-4 sm:p-6 space-y-6 animate-fade-in pb-24 md:pb-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-text-primary">Recurring Expenses</h2>
                    <p className="text-text-secondary">Manage your subscriptions and regular payments</p>
                </div>
                <button
                    onClick={() => { setShowForm(true); setEditingId(null) }}
                    className="btn-primary flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    <span className="hidden sm:inline">Add Subscription</span>
                </button>
            </div>

            {/* Form Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="glass-card p-6 w-full max-w-md animate-scale-in">
                        <h3 className="text-xl font-bold mb-4 text-text-primary">
                            {editingId ? 'Edit' : 'Add'} Recurring Expense
                        </h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-2 text-text-secondary">Name</label>
                                <input
                                    type="text"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    placeholder="Netflix, Rent, EMI..."
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-2 text-text-secondary">Amount (₹)</label>
                                    <input
                                        type="number"
                                        value={form.amount}
                                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                        placeholder="500"
                                        className="input-field"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-2 text-text-secondary">Frequency</label>
                                    <select
                                        value={form.frequency}
                                        onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                                        className="input-field"
                                    >
                                        <option value="daily">Daily</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="monthly">Monthly</option>
                                        <option value="yearly">Yearly</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-2 text-text-secondary">Category</label>
                                    <select
                                        value={form.category_id}
                                        onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                                        className="input-field"
                                    >
                                        <option value="">Select...</option>
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-2 text-text-secondary">Payment Method</label>
                                    <select
                                        value={form.payment_method}
                                        onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                                        className="input-field"
                                    >
                                        <option value="UPI">UPI</option>
                                        <option value="Card">Card</option>
                                        <option value="Cash">Cash</option>
                                        <option value="Bank Transfer">Bank Transfer</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-2 text-text-secondary">Next Due Date</label>
                                <input
                                    type="date"
                                    value={form.next_due_date}
                                    onChange={(e) => setForm({ ...form, next_due_date: e.target.value })}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="submit" className="btn-primary flex-1">
                                    {editingId ? 'Update' : 'Add'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowForm(false); setEditingId(null) }}
                                    className="btn-secondary flex-1"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Expenses List */}
            {expenses.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <div className="w-20 h-20 rounded-2xl bg-surface-elevated flex items-center justify-center mx-auto mb-4">
                        <RefreshCw className="w-10 h-10 text-text-muted" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2 text-text-primary">No recurring expenses</h3>
                    <p className="text-text-secondary mb-6">
                        Add your subscriptions and regular payments to track them automatically
                    </p>
                    <button
                        onClick={() => setShowForm(true)}
                        className="btn-primary"
                    >
                        Add Your First Subscription
                    </button>
                </div>
            ) : (
                <div className="grid gap-4">
                    {expenses.map((expense) => {
                        const daysUntil = getDaysUntilDue(expense.next_due_date)
                        const isOverdue = daysUntil < 0
                        const isDueSoon = daysUntil <= 3 && daysUntil >= 0
                        const FrequencyIcon = frequencyIcons[expense.frequency]

                        return (
                            <div
                                key={expense.id}
                                className={`glass-card-hover p-5 transition-all ${!expense.is_active ? 'opacity-50' : ''
                                    }`}
                            >
                                <div className="flex items-center justify-between flex-wrap gap-4">
                                    <div className="flex items-center gap-4">
                                        <div className={`icon-box ${isOverdue
                                            ? 'icon-box-danger'
                                            : isDueSoon
                                                ? 'icon-box-warning'
                                                : 'icon-box-primary'
                                            }`}>
                                            <FrequencyIcon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-lg text-text-primary">{expense.name}</h3>
                                            <div className="flex items-center gap-2 text-sm text-text-secondary">
                                                <span>{frequencyLabels[expense.frequency]}</span>
                                                <span className="w-1 h-1 rounded-full bg-text-muted" />
                                                <span>{expense.payment_method}</span>
                                                {expense.categories && (
                                                    <>
                                                        <span className="w-1 h-1 rounded-full bg-text-muted" />
                                                        <span>{expense.categories.name}</span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-6">
                                        <div className="text-right">
                                            <div className="text-2xl font-bold text-text-primary">
                                                ₹{expense.amount.toLocaleString()}
                                            </div>
                                            <div className={`text-sm flex items-center justify-end gap-1 ${isOverdue
                                                ? 'text-red-400'
                                                : isDueSoon
                                                    ? 'text-amber-400'
                                                    : 'text-text-secondary'
                                                }`}>
                                                <Calendar className="w-3 h-3" />
                                                {isOverdue
                                                    ? `${Math.abs(daysUntil)} days overdue`
                                                    : daysUntil === 0
                                                        ? 'Due today'
                                                        : `Due in ${daysUntil} days`
                                                }
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => toggleActive(expense.id, expense.is_active)}
                                                className={`p-2.5 rounded-xl transition-colors ${expense.is_active
                                                    ? 'bg-emerald-500/15 text-emerald-400'
                                                    : 'bg-surface-elevated text-text-muted'
                                                    }`}
                                                title={expense.is_active ? 'Active' : 'Paused'}
                                            >
                                                {expense.is_active ? (
                                                    <Check className="w-4 h-4" />
                                                ) : (
                                                    <X className="w-4 h-4" />
                                                )}
                                            </button>
                                            <button
                                                onClick={() => handleEdit(expense)}
                                                className="p-2.5 rounded-xl bg-surface-elevated hover:bg-surface-card text-text-secondary hover:text-text-primary transition-colors"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(expense.id)}
                                                className="p-2.5 rounded-xl bg-surface-elevated hover:bg-red-500/15 text-text-secondary hover:text-red-400 transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
