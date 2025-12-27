import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import {
    FileImage,
    Trash2,
    Download,
    Eye,
    Loader2,
    Upload,
    X,
    Check,
    Receipt
} from 'lucide-react'
import { format } from 'date-fns'

interface ReceiptData {
    id: string
    file_url: string
    file_name: string
    file_type: string
    extracted_data: any
    uploaded_at: string
    expense_id: string | null
}

export default function Receipts() {
    const [receipts, setReceipts] = useState<ReceiptData[]>([])
    const [loading, setLoading] = useState(true)
    const [uploading, setUploading] = useState(false)
    const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null)
    const [previewOpen, setPreviewOpen] = useState(false)

    useEffect(() => {
        fetchReceipts()
    }, [])

    const fetchReceipts = async () => {
        setLoading(true)
        const { data } = await supabase
            .from('receipts')
            .select('*')
            .order('uploaded_at', { ascending: false })

        if (data) setReceipts(data)
        setLoading(false)
    }

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files
        if (!files || files.length === 0) return

        setUploading(true)

        try {
            const { data: { session } } = await supabase.auth.getSession()

            for (const file of Array.from(files)) {
                const formData = new FormData()
                formData.append('receipt', file)

                await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scan-receipt`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${session?.access_token}`
                    },
                    body: formData
                })
            }

            fetchReceipts()
        } catch (error) {
            console.error('Upload failed:', error)
        } finally {
            setUploading(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this receipt?')) return
        await supabase.from('receipts').delete().eq('id', id)
        fetchReceipts()
        if (selectedReceipt?.id === id) {
            setSelectedReceipt(null)
        }
    }

    const createExpenseFromReceipt = async (receipt: ReceiptData) => {
        if (!receipt.extracted_data) return

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const extracted = receipt.extracted_data

        let categoryId = null
        if (extracted.vendor) {
            const { data: cats } = await supabase.from('categories').select('id').eq('name', 'Shopping').single()
            categoryId = cats?.id
        }

        const { data: expense } = await supabase
            .from('expenses')
            .insert({
                user_id: user.id,
                amount: extracted.amount,
                currency: extracted.currency || 'INR',
                category_id: categoryId,
                payment_method: extracted.payment_method || 'Card',
                expense_date: extracted.date || new Date().toISOString().split('T')[0],
                notes: `From receipt: ${extracted.vendor || receipt.file_name}`
            })
            .select()
            .single()

        if (expense) {
            await supabase
                .from('receipts')
                .update({ expense_id: expense.id })
                .eq('id', receipt.id)

            alert('Expense created successfully!')
            fetchReceipts()
        }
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
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-text-primary">Receipts & Invoices</h2>
                    <p className="text-text-secondary">Store and organize your digital receipts</p>
                </div>
                <label className="btn-primary flex items-center gap-2 cursor-pointer">
                    {uploading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <Upload className="w-5 h-5" />
                    )}
                    <span>Upload Receipt</span>
                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUpload}
                        className="hidden"
                        disabled={uploading}
                    />
                </label>
            </div>

            {/* Preview Modal */}
            {previewOpen && selectedReceipt && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="relative max-w-4xl max-h-[90vh] overflow-auto animate-scale-in">
                        <button
                            onClick={() => setPreviewOpen(false)}
                            className="absolute top-4 right-4 p-2.5 bg-surface-card/80 backdrop-blur-sm hover:bg-surface-card rounded-full transition-colors border border-border"
                        >
                            <X className="w-5 h-5 text-text-primary" />
                        </button>
                        <img
                            src={selectedReceipt.file_url}
                            alt={selectedReceipt.file_name}
                            className="max-w-full max-h-[85vh] object-contain rounded-2xl"
                        />
                    </div>
                </div>
            )}

            {/* Receipts Grid */}
            {receipts.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <div className="w-20 h-20 rounded-2xl bg-surface-elevated flex items-center justify-center mx-auto mb-4">
                        <Receipt className="w-10 h-10 text-text-muted" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2 text-text-primary">No receipts yet</h3>
                    <p className="text-text-secondary mb-6">
                        Upload receipt images to extract and track expenses automatically
                    </p>
                    <label className="btn-primary inline-flex items-center gap-2 cursor-pointer">
                        <Upload className="w-5 h-5" />
                        Upload Your First Receipt
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleUpload}
                            className="hidden"
                        />
                    </label>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {receipts.map(receipt => (
                        <div
                            key={receipt.id}
                            className={`glass-card overflow-hidden transition-all ${selectedReceipt?.id === receipt.id ? 'ring-2 ring-primary' : ''
                                }`}
                        >
                            {/* Receipt Image */}
                            <div
                                className="aspect-[4/3] bg-surface-elevated cursor-pointer relative group"
                                onClick={() => { setSelectedReceipt(receipt); setPreviewOpen(true) }}
                            >
                                <img
                                    src={receipt.file_url}
                                    alt={receipt.file_name}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%231a1a24" width="100" height="100"/><text x="50" y="55" text-anchor="middle" fill="%2371717a" font-size="14">No Preview</text></svg>'
                                    }}
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                    <div className="opacity-0 group-hover:opacity-100 transition-all transform scale-90 group-hover:scale-100">
                                        <div className="p-3 rounded-full bg-surface-card/90 backdrop-blur-sm">
                                            <Eye className="w-6 h-6 text-text-primary" />
                                        </div>
                                    </div>
                                </div>
                                {receipt.expense_id && (
                                    <div className="absolute top-3 right-3 p-1.5 bg-emerald-500 rounded-full shadow-lg">
                                        <Check className="w-4 h-4 text-white" />
                                    </div>
                                )}
                            </div>

                            {/* Receipt Info */}
                            <div className="p-4">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <h3 className="font-medium truncate max-w-[180px] text-text-primary" title={receipt.file_name}>
                                            {receipt.file_name}
                                        </h3>
                                        <p className="text-sm text-text-secondary">
                                            {format(new Date(receipt.uploaded_at), 'MMM dd, yyyy')}
                                        </p>
                                    </div>
                                    <div className="flex gap-1">
                                        <a
                                            href={receipt.file_url}
                                            download
                                            className="p-2 rounded-lg hover:bg-surface-elevated text-text-secondary hover:text-text-primary transition-colors"
                                        >
                                            <Download className="w-4 h-4" />
                                        </a>
                                        <button
                                            onClick={() => handleDelete(receipt.id)}
                                            className="p-2 rounded-lg hover:bg-red-500/15 text-text-secondary hover:text-red-400 transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Extracted Data */}
                                {receipt.extracted_data ? (
                                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-sm font-medium text-emerald-400">
                                                Extracted Data
                                            </span>
                                            {!receipt.expense_id && (
                                                <button
                                                    onClick={() => createExpenseFromReceipt(receipt)}
                                                    className="text-xs bg-emerald-500 text-white px-2.5 py-1 rounded-lg hover:bg-emerald-600 transition-colors font-medium"
                                                >
                                                    Create Expense
                                                </button>
                                            )}
                                        </div>
                                        <div className="text-sm space-y-1">
                                            {receipt.extracted_data.amount && (
                                                <div className="flex justify-between">
                                                    <span className="text-text-secondary">Amount:</span>
                                                    <span className="font-bold text-text-primary">₹{receipt.extracted_data.amount}</span>
                                                </div>
                                            )}
                                            {receipt.extracted_data.vendor && (
                                                <div className="flex justify-between">
                                                    <span className="text-text-secondary">Vendor:</span>
                                                    <span className="text-text-primary">{receipt.extracted_data.vendor}</span>
                                                </div>
                                            )}
                                            {receipt.extracted_data.date && (
                                                <div className="flex justify-between">
                                                    <span className="text-text-secondary">Date:</span>
                                                    <span className="text-text-primary">{receipt.extracted_data.date}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                                        <p className="text-sm text-amber-400">
                                            Data extraction pending or failed
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
