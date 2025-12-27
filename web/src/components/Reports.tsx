import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import {
    FileText,
    Download,
    Calendar,
    Loader2,
    TrendingUp,
    PieChart,
    BarChart3,
    ArrowRight
} from 'lucide-react'
import { format, subWeeks, subMonths } from 'date-fns'

interface Report {
    id: string
    report_type: string
    period_start: string
    period_end: string
    total_spent: number
    report_data: any
    created_at: string
}

export default function Reports() {
    const [reports, setReports] = useState<Report[]>([])
    const [loading, setLoading] = useState(true)
    const [generating, setGenerating] = useState<string | null>(null)
    const [selectedReport, setSelectedReport] = useState<Report | null>(null)

    useEffect(() => {
        fetchReports()
    }, [])

    const fetchReports = async () => {
        setLoading(true)
        const { data } = await supabase
            .from('reports')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20)

        if (data) setReports(data)
        setLoading(false)
    }

    const generateReport = async (type: 'weekly' | 'monthly') => {
        setGenerating(type)

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        let periodStart: Date, periodEnd: Date

        if (type === 'weekly') {
            periodEnd = new Date()
            periodStart = subWeeks(periodEnd, 1)
        } else {
            periodEnd = new Date()
            periodStart = subMonths(periodEnd, 1)
        }

        const { data: expenses } = await supabase
            .from('expenses')
            .select('*, categories(name)')
            .gte('expense_date', periodStart.toISOString().split('T')[0])
            .lte('expense_date', periodEnd.toISOString().split('T')[0])
            .order('expense_date', { ascending: true })

        if (!expenses) {
            setGenerating(null)
            return
        }

        const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0)

        const categoryBreakdown: Record<string, number> = {}
        expenses.forEach(e => {
            const cat = e.categories?.name || 'Other'
            categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + Number(e.amount)
        })

        const dailyBreakdown: Record<string, number> = {}
        expenses.forEach(e => {
            const date = e.expense_date.split('T')[0]
            dailyBreakdown[date] = (dailyBreakdown[date] || 0) + Number(e.amount)
        })

        const paymentBreakdown: Record<string, number> = {}
        expenses.forEach(e => {
            const method = e.payment_method || 'Unknown'
            paymentBreakdown[method] = (paymentBreakdown[method] || 0) + Number(e.amount)
        })

        const reportData = {
            totalSpent,
            expenseCount: expenses.length,
            avgPerExpense: expenses.length > 0 ? totalSpent / expenses.length : 0,
            categoryBreakdown: Object.entries(categoryBreakdown)
                .map(([name, amount]) => ({ name, amount }))
                .sort((a, b) => b.amount - a.amount),
            dailyBreakdown: Object.entries(dailyBreakdown)
                .map(([date, amount]) => ({ date, amount })),
            paymentBreakdown: Object.entries(paymentBreakdown)
                .map(([method, amount]) => ({ method, amount }))
                .sort((a, b) => b.amount - a.amount),
            topExpenses: expenses
                .sort((a, b) => Number(b.amount) - Number(a.amount))
                .slice(0, 5)
                .map(e => ({
                    amount: e.amount,
                    category: e.categories?.name,
                    date: e.expense_date,
                    notes: e.notes
                }))
        }

        const { data: newReport } = await supabase
            .from('reports')
            .insert({
                user_id: user.id,
                report_type: type,
                period_start: periodStart.toISOString().split('T')[0],
                period_end: periodEnd.toISOString().split('T')[0],
                total_spent: totalSpent,
                report_data: reportData
            })
            .select()
            .single()

        if (newReport) {
            setReports(prev => [newReport, ...prev])
            setSelectedReport(newReport)
        }

        setGenerating(null)
    }

    const downloadReport = (report: Report) => {
        const data = report.report_data
        let content = `# ${report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)} Expense Report\n`
        content += `Period: ${format(new Date(report.period_start), 'MMM dd, yyyy')} - ${format(new Date(report.period_end), 'MMM dd, yyyy')}\n\n`
        content += `## Summary\n`
        content += `- Total Spent: ₹${report.total_spent.toLocaleString()}\n`
        content += `- Number of Expenses: ${data.expenseCount}\n`
        content += `- Average per Expense: ₹${data.avgPerExpense.toFixed(2)}\n\n`
        content += `## Category Breakdown\n`
        data.categoryBreakdown.forEach((cat: any) => {
            content += `- ${cat.name}: ₹${cat.amount.toLocaleString()}\n`
        })
        content += `\n## Top Expenses\n`
        data.topExpenses.forEach((exp: any, i: number) => {
            content += `${i + 1}. ₹${exp.amount} - ${exp.category || 'Other'} (${exp.date})\n`
        })

        const blob = new Blob([content], { type: 'text/markdown' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `expense-report-${report.report_type}-${report.period_end}.md`
        a.click()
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
            <div>
                <h2 className="text-2xl font-bold text-text-primary">Reports</h2>
                <p className="text-text-secondary">Generate and view spending summaries</p>
            </div>

            {/* Generate Buttons */}
            <div className="flex flex-wrap gap-4">
                <button
                    onClick={() => generateReport('weekly')}
                    disabled={generating !== null}
                    className="btn-primary flex items-center gap-2"
                >
                    {generating === 'weekly' ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <Calendar className="w-5 h-5" />
                    )}
                    Generate Weekly Report
                </button>
                <button
                    onClick={() => generateReport('monthly')}
                    disabled={generating !== null}
                    className="btn-secondary flex items-center gap-2"
                >
                    {generating === 'monthly' ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <Calendar className="w-5 h-5" />
                    )}
                    Generate Monthly Report
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Reports List */}
                <div className="lg:col-span-1 space-y-4">
                    <h3 className="font-bold text-lg text-text-primary">Recent Reports</h3>
                    {reports.length === 0 ? (
                        <div className="glass-card p-6 text-center text-text-secondary">
                            <div className="w-16 h-16 rounded-2xl bg-surface-elevated flex items-center justify-center mx-auto mb-4">
                                <FileText className="w-8 h-8 text-text-muted" />
                            </div>
                            <p>No reports yet. Generate your first report!</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {reports.map(report => (
                                <button
                                    key={report.id}
                                    onClick={() => setSelectedReport(report)}
                                    className={`w-full text-left p-4 rounded-xl transition-all group ${selectedReport?.id === report.id
                                        ? 'bg-primary/15 border border-primary/50'
                                        : 'glass-card-hover'
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-medium capitalize text-text-primary flex items-center gap-2">
                                                {report.report_type}
                                                <ArrowRight className={`w-4 h-4 transition-transform ${selectedReport?.id === report.id ? 'translate-x-0' : '-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'}`} />
                                            </div>
                                            <div className="text-sm text-text-secondary">
                                                {format(new Date(report.period_start), 'MMM dd')} - {format(new Date(report.period_end), 'MMM dd, yyyy')}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-bold text-text-primary">₹{report.total_spent.toLocaleString()}</div>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Report Details */}
                <div className="lg:col-span-2">
                    {selectedReport ? (
                        <div className="glass-card p-6 space-y-6 animate-fade-in">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-bold capitalize text-text-primary">{selectedReport.report_type} Report</h3>
                                    <p className="text-text-secondary">
                                        {format(new Date(selectedReport.period_start), 'MMMM dd, yyyy')} - {format(new Date(selectedReport.period_end), 'MMMM dd, yyyy')}
                                    </p>
                                </div>
                                <button
                                    onClick={() => downloadReport(selectedReport)}
                                    className="btn-secondary flex items-center gap-2"
                                >
                                    <Download className="w-4 h-4" />
                                    Download
                                </button>
                            </div>

                            {/* Summary Stats */}
                            <div className="grid grid-cols-3 gap-4">
                                <div className="p-4 rounded-xl bg-primary/10 border border-primary/20">
                                    <div className="text-sm text-text-secondary">Total Spent</div>
                                    <div className="text-2xl font-bold text-primary">
                                        ₹{selectedReport.total_spent.toLocaleString()}
                                    </div>
                                </div>
                                <div className="p-4 rounded-xl bg-accent/10 border border-accent/20">
                                    <div className="text-sm text-text-secondary">Expenses</div>
                                    <div className="text-2xl font-bold text-accent">
                                        {selectedReport.report_data.expenseCount}
                                    </div>
                                </div>
                                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                                    <div className="text-sm text-text-secondary">Avg/Expense</div>
                                    <div className="text-2xl font-bold text-emerald-400">
                                        ₹{selectedReport.report_data.avgPerExpense.toFixed(0)}
                                    </div>
                                </div>
                            </div>

                            {/* Category Breakdown */}
                            <div>
                                <h4 className="font-bold mb-4 flex items-center gap-2 text-text-primary">
                                    <PieChart className="w-4 h-4 text-primary" />
                                    Category Breakdown
                                </h4>
                                <div className="space-y-3">
                                    {selectedReport.report_data.categoryBreakdown.map((cat: any) => (
                                        <div key={cat.name} className="flex items-center gap-3">
                                            <div className="w-24 text-sm font-medium text-text-secondary">{cat.name}</div>
                                            <div className="flex-1 h-3 bg-surface-elevated rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500"
                                                    style={{
                                                        width: `${(cat.amount / selectedReport.total_spent * 100)}%`
                                                    }}
                                                />
                                            </div>
                                            <div className="w-24 text-right font-mono text-sm text-text-primary">
                                                ₹{cat.amount.toLocaleString()}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Top Expenses */}
                            <div>
                                <h4 className="font-bold mb-4 flex items-center gap-2 text-text-primary">
                                    <TrendingUp className="w-4 h-4 text-primary" />
                                    Top Expenses
                                </h4>
                                <div className="space-y-2">
                                    {selectedReport.report_data.topExpenses.map((exp: any, i: number) => (
                                        <div
                                            key={i}
                                            className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-sm font-bold text-primary">
                                                    {i + 1}
                                                </div>
                                                <div>
                                                    <div className="font-medium text-text-primary">{exp.category || 'Other'}</div>
                                                    <div className="text-xs text-text-muted">{exp.date}</div>
                                                </div>
                                            </div>
                                            <div className="font-bold text-text-primary">₹{exp.amount.toLocaleString()}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="glass-card p-12 text-center text-text-secondary">
                            <div className="w-20 h-20 rounded-2xl bg-surface-elevated flex items-center justify-center mx-auto mb-4">
                                <BarChart3 className="w-10 h-10 text-text-muted" />
                            </div>
                            <h3 className="text-xl font-semibold mb-2 text-text-primary">Select a report</h3>
                            <p>Click on a report to view details, or generate a new one</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
