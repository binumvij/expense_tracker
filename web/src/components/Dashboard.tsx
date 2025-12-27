import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import {
    TrendingUp,
    TrendingDown,
    Wallet,
    Calendar,
    Sparkles,
    RefreshCw,
    Loader2,
    CreditCard,
    ShoppingBag,
    Car,
    Film,
    Heart,
    Lightbulb,
    BookOpen,
    Plane,
    Home,
    Package,
    Utensils,
    Trash2,
    Clock,
    ChevronDown,
    ChevronUp,
    ArrowUpCircle,
    ArrowDownCircle,
    Briefcase,
    DollarSign,
    RotateCcw
} from 'lucide-react'
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
} from 'recharts'
import { format, subDays, parseISO } from 'date-fns'

interface Expense {
    id: string
    amount: number
    expense_date: string
    notes: string | null
    payment_method: string | null
    categories: { name: string; is_income: boolean } | null
}

interface Insight {
    type: string
    text: string
    icon: string
}

const COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#14b8a6']

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Income', 'Refund']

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
    'Other': Package,
    'Salary': Briefcase,
    'Freelance': DollarSign,
    'Income': ArrowDownCircle,
    'Refund': RotateCcw,
    'Investment': TrendingUp
}

export default function Dashboard() {
    const [loading, setLoading] = useState(true)
    const [insightsLoading, setInsightsLoading] = useState(false)
    const [expenses, setExpenses] = useState<Expense[]>([])
    const [insights, setInsights] = useState<Insight[]>([])
    const [showAllExpenses, setShowAllExpenses] = useState(false)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    const [stats, setStats] = useState({
        totalExpenses: 0,
        totalIncome: 0,
        netBalance: 0,
        avgDaily: 0,
        expenseCount: 0
    })
    const [chartData, setChartData] = useState<any[]>([])
    const [categoryData, setCategoryData] = useState<any[]>([])

    useEffect(() => {
        fetchData()
    }, [])

    const isIncomeCategory = (categoryName: string | undefined) => {
        if (!categoryName) return false
        return INCOME_CATEGORIES.includes(categoryName)
    }

    const fetchData = async () => {
        setLoading(true)

        const thirtyDaysAgo = subDays(new Date(), 30)

        const { data: expensesData } = await supabase
            .from('expenses')
            .select('*, categories(name, is_income)')
            .gte('expense_date', thirtyDaysAgo.toISOString().split('T')[0])
            .order('expense_date', { ascending: false })

        if (expensesData) {
            setExpenses(expensesData)

            // Separate income and expenses
            let totalIncome = 0
            let totalExpenses = 0

            expensesData.forEach(e => {
                const isIncome = e.categories?.is_income || isIncomeCategory(e.categories?.name)
                if (isIncome) {
                    totalIncome += Number(e.amount)
                } else {
                    totalExpenses += Number(e.amount)
                }
            })

            setStats({
                totalExpenses,
                totalIncome,
                netBalance: totalIncome - totalExpenses,
                avgDaily: expensesData.length > 0 ? totalExpenses / 30 : 0,
                expenseCount: expensesData.length
            })

            // Chart data - separate income and expenses
            const dailyData: Record<string, { income: number; expense: number }> = {}
            for (let i = 13; i >= 0; i--) {
                const date = format(subDays(new Date(), i), 'yyyy-MM-dd')
                dailyData[date] = { income: 0, expense: 0 }
            }

            expensesData.forEach(e => {
                const date = e.expense_date.split('T')[0]
                if (dailyData[date] !== undefined) {
                    const isIncome = e.categories?.is_income || isIncomeCategory(e.categories?.name)
                    if (isIncome) {
                        dailyData[date].income += Number(e.amount)
                    } else {
                        dailyData[date].expense += Number(e.amount)
                    }
                }
            })

            setChartData(Object.entries(dailyData).map(([date, data]) => ({
                date: format(parseISO(date), 'dd MMM'),
                income: data.income,
                expense: data.expense
            })))

            // Category breakdown - only expenses
            const catBreakdown: Record<string, number> = {}
            expensesData.forEach(e => {
                const isIncome = e.categories?.is_income || isIncomeCategory(e.categories?.name)
                if (!isIncome) {
                    const cat = e.categories?.name || 'Other'
                    catBreakdown[cat] = (catBreakdown[cat] || 0) + Number(e.amount)
                }
            })

            setCategoryData(Object.entries(catBreakdown)
                .map(([name, value]) => ({ name, value }))
                .sort((a, b) => b.value - a.value)
            )
        }

        setLoading(false)
    }

    const deleteExpense = async (id: string) => {
        if (!confirm('Delete this transaction?')) return

        setDeletingId(id)
        const { error } = await supabase.from('expenses').delete().eq('id', id)

        if (!error) {
            setExpenses(prev => prev.filter(e => e.id !== id))
            fetchData()
        }
        setDeletingId(null)
    }

    const fetchInsights = async () => {
        setInsightsLoading(true)
        try {
            const { data: { session } } = await supabase.auth.getSession()

            const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-insights`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session?.access_token}`,
                    'Content-Type': 'application/json'
                }
            })

            if (response.ok) {
                const data = await response.json()
                setInsights(data.insights || [])
            }
        } catch (error) {
            console.error('Failed to fetch insights:', error)
        } finally {
            setInsightsLoading(false)
        }
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="glass-card p-3 text-sm">
                    <p className="font-medium text-text-secondary mb-1">{label}</p>
                    {payload.map((entry: any, index: number) => (
                        <p key={index} className={`font-bold ${entry.dataKey === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {entry.dataKey === 'income' ? '+' : '-'}₹{entry.value.toLocaleString()}
                        </p>
                    ))}
                </div>
            )
        }
        return null
    }

    const getCategoryIcon = (categoryName: string) => {
        const Icon = categoryIcons[categoryName] || Package
        return Icon
    }

    const displayedExpenses = showAllExpenses ? expenses : expenses.slice(0, 5)

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="p-4 sm:p-6 space-y-6 animate-fade-in pb-24 md:pb-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Expenses */}
                <div className="glass-card-hover p-5">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="icon-box icon-box-danger">
                            <ArrowUpCircle className="w-5 h-5" />
                        </div>
                        <span className="text-sm text-text-secondary">Expenses</span>
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold text-red-400">
                        ₹{stats.totalExpenses.toLocaleString()}
                    </div>
                    <div className="text-sm text-text-muted mt-2">
                        This month's spending
                    </div>
                </div>

                {/* Total Income */}
                <div className="glass-card-hover p-5">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="icon-box icon-box-success">
                            <ArrowDownCircle className="w-5 h-5" />
                        </div>
                        <span className="text-sm text-text-secondary">Income</span>
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold text-emerald-400">
                        ₹{stats.totalIncome.toLocaleString()}
                    </div>
                    <div className="text-sm text-text-muted mt-2">
                        This month's earnings
                    </div>
                </div>

                {/* Net Balance */}
                <div className="glass-card-hover p-5">
                    <div className="flex items-center gap-3 mb-3">
                        <div className={`icon-box ${stats.netBalance >= 0 ? 'icon-box-success' : 'icon-box-danger'}`}>
                            <Wallet className="w-5 h-5" />
                        </div>
                        <span className="text-sm text-text-secondary">Net Balance</span>
                    </div>
                    <div className={`text-2xl sm:text-3xl font-bold ${stats.netBalance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {stats.netBalance >= 0 ? '+' : ''}₹{stats.netBalance.toLocaleString()}
                    </div>
                    <div className="text-sm text-text-muted mt-2">
                        {stats.netBalance >= 0 ? 'You\'re saving!' : 'Spending more than earning'}
                    </div>
                </div>

                {/* Top Category */}
                <div className="glass-card-hover p-5">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="icon-box icon-box-primary">
                            <CreditCard className="w-5 h-5" />
                        </div>
                        <span className="text-sm text-text-secondary">Top Expense</span>
                    </div>
                    {categoryData[0] ? (
                        <>
                            <div className="flex items-center gap-2">
                                {(() => {
                                    const Icon = getCategoryIcon(categoryData[0].name)
                                    return <Icon className="w-6 h-6 text-primary" />
                                })()}
                                <span className="text-xl sm:text-2xl font-bold text-text-primary">{categoryData[0].name}</span>
                            </div>
                            <div className="text-sm text-text-muted mt-2">
                                ₹{categoryData[0].value.toLocaleString()} spent
                            </div>
                        </>
                    ) : (
                        <div className="text-text-muted">No expenses yet</div>
                    )}
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Income vs Expense Trend */}
                <div className="glass-card p-6">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-text-primary">
                        <TrendingUp className="w-5 h-5 text-primary" />
                        Income vs Expenses
                    </h3>
                    <div className="flex gap-4 mb-4">
                        <div className="flex items-center gap-2 text-sm">
                            <div className="w-3 h-3 rounded-full bg-emerald-400" />
                            <span className="text-text-secondary">Income</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                            <div className="w-3 h-3 rounded-full bg-red-400" />
                            <span className="text-text-secondary">Expenses</span>
                        </div>
                    </div>
                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 12, fill: '#71717a' }}
                                    axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fontSize: 12, fill: '#71717a' }}
                                    tickFormatter={(value) => `₹${value}`}
                                    axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                                    tickLine={false}
                                />
                                <Tooltip content={<CustomTooltip />} />
                                <Line
                                    type="monotone"
                                    dataKey="income"
                                    stroke="#10b981"
                                    strokeWidth={2}
                                    dot={{ fill: '#10b981', strokeWidth: 0, r: 3 }}
                                    activeDot={{ r: 5, fill: '#10b981', stroke: '#34d399', strokeWidth: 2 }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="expense"
                                    stroke="#ef4444"
                                    strokeWidth={2}
                                    dot={{ fill: '#ef4444', strokeWidth: 0, r: 3 }}
                                    activeDot={{ r: 5, fill: '#ef4444', stroke: '#f87171', strokeWidth: 2 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Category Breakdown */}
                <div className="glass-card p-6">
                    <h3 className="text-lg font-bold mb-4 text-text-primary">Expense Breakdown</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={categoryData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={50}
                                        outerRadius={80}
                                        paddingAngle={2}
                                        dataKey="value"
                                    >
                                        {categoryData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value: number) => `₹${value.toLocaleString()}`}
                                        contentStyle={{
                                            backgroundColor: '#1a1a24',
                                            border: '1px solid rgba(255,255,255,0.08)',
                                            borderRadius: '12px'
                                        }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 overflow-y-auto max-h-48">
                            {categoryData.map((cat, index) => {
                                const Icon = getCategoryIcon(cat.name)
                                return (
                                    <div key={cat.name} className="flex items-center justify-between text-sm">
                                        <div className="flex items-center gap-2">
                                            <div
                                                className="w-3 h-3 rounded-full"
                                                style={{ backgroundColor: COLORS[index % COLORS.length] }}
                                            />
                                            <Icon className="w-4 h-4 text-text-secondary" />
                                            <span className="text-text-primary">{cat.name}</span>
                                        </div>
                                        <span className="font-mono font-medium text-text-secondary">₹{cat.value.toLocaleString()}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Transactions */}
            <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-text-primary">
                        <Clock className="w-5 h-5 text-primary" />
                        Recent Transactions
                    </h3>
                    <span className="text-sm text-text-muted">{expenses.length} total</span>
                </div>

                {expenses.length === 0 ? (
                    <div className="text-center py-8 text-text-secondary">
                        <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p>No transactions yet. Start tracking in the Chat!</p>
                        <p className="text-sm text-text-muted mt-1">Try: "Received salary 50000" or "Spent 500 on lunch"</p>
                    </div>
                ) : (
                    <>
                        <div className="space-y-2">
                            {displayedExpenses.map((expense) => {
                                const Icon = getCategoryIcon(expense.categories?.name || 'Other')
                                const isIncome = expense.categories?.is_income || isIncomeCategory(expense.categories?.name)
                                return (
                                    <div
                                        key={expense.id}
                                        className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated hover:bg-surface-card transition-colors group"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`icon-box ${isIncome ? 'icon-box-success' : 'icon-box-primary'}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-medium text-text-primary flex items-center gap-2">
                                                    {expense.categories?.name || 'Other'}
                                                    {isIncome && (
                                                        <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">Income</span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-text-muted flex items-center gap-2">
                                                    <span>{format(parseISO(expense.expense_date), 'dd MMM yyyy')}</span>
                                                    {expense.payment_method && (
                                                        <>
                                                            <span className="w-1 h-1 rounded-full bg-text-muted" />
                                                            <span>{expense.payment_method}</span>
                                                        </>
                                                    )}
                                                </div>
                                                {expense.notes && (
                                                    <div className="text-xs text-text-muted mt-0.5 truncate max-w-[200px]">
                                                        {expense.notes}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className={`font-bold ${isIncome ? 'text-emerald-400' : 'text-text-primary'}`}>
                                                {isIncome ? '+' : '-'}₹{Number(expense.amount).toLocaleString()}
                                            </div>
                                            <button
                                                onClick={() => deleteExpense(expense.id)}
                                                disabled={deletingId === expense.id}
                                                className="p-2 rounded-lg opacity-0 group-hover:opacity-100 bg-surface-card hover:bg-red-500/15 text-text-secondary hover:text-red-400 transition-all"
                                            >
                                                {deletingId === expense.id ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Trash2 className="w-4 h-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        {expenses.length > 5 && (
                            <button
                                onClick={() => setShowAllExpenses(!showAllExpenses)}
                                className="w-full mt-4 py-2 text-sm text-text-secondary hover:text-text-primary transition-colors flex items-center justify-center gap-1"
                            >
                                {showAllExpenses ? (
                                    <>
                                        <ChevronUp className="w-4 h-4" />
                                        Show Less
                                    </>
                                ) : (
                                    <>
                                        <ChevronDown className="w-4 h-4" />
                                        Show All ({expenses.length - 5} more)
                                    </>
                                )}
                            </button>
                        )}
                    </>
                )}
            </div>

            {/* AI Insights */}
            <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-text-primary">
                        <Sparkles className="w-5 h-5 text-amber-400" />
                        AI Insights
                    </h3>
                    <button
                        onClick={fetchInsights}
                        disabled={insightsLoading}
                        className="btn-secondary flex items-center gap-2 text-sm"
                    >
                        {insightsLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <RefreshCw className="w-4 h-4" />
                        )}
                        Generate
                    </button>
                </div>

                {insights.length === 0 ? (
                    <div className="text-center py-8 text-text-secondary">
                        <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p>Click "Generate" to get AI-powered spending insights</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {insights.map((insight, index) => (
                            <div
                                key={index}
                                className="p-4 rounded-xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="icon-box icon-box-primary">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <p className="text-sm text-text-secondary">{insight.text}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
