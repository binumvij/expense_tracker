import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'
import Login from './components/Login'
import Chat from './components/Chat'
import Dashboard from './components/Dashboard'
import RecurringExpenses from './components/RecurringExpenses'
import Reports from './components/Reports'
import Receipts from './components/Receipts'
import {
    MessageSquare,
    LayoutDashboard,
    RefreshCw,
    FileText,
    Receipt as ReceiptIcon,
    LogOut,
    Menu,
    X,
    Wallet
} from 'lucide-react'

type Tab = 'chat' | 'dashboard' | 'recurring' | 'reports' | 'receipts'

function App() {
    const [session, setSession] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState<Tab>('chat')
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setLoading(false)
        })

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session)
        })

        return () => subscription.unsubscribe()
    }, [])

    const handleLogout = async () => {
        await supabase.auth.signOut()
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center animate-pulse-glow">
                        <Wallet className="w-8 h-8 text-white" />
                    </div>
                    <div className="text-xl font-bold gradient-text">ExpenseAI</div>
                </div>
            </div>
        )
    }

    if (!session) {
        return <Login />
    }

    const tabs = [
        { id: 'chat' as Tab, label: 'Chat', icon: MessageSquare },
        { id: 'dashboard' as Tab, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'recurring' as Tab, label: 'Subscriptions', icon: RefreshCw },
        { id: 'reports' as Tab, label: 'Reports', icon: FileText },
        { id: 'receipts' as Tab, label: 'Receipts', icon: ReceiptIcon },
    ]

    return (
        <div className="min-h-screen bg-surface">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-2xl border-b border-border">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="flex items-center justify-between h-16">
                        {/* Logo */}
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
                                <Wallet className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold gradient-text hidden sm:block">ExpenseAI</span>
                        </div>

                        {/* Desktop Nav */}
                        <nav className="hidden md:flex items-center gap-1">
                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`nav-link flex items-center gap-2 ${activeTab === tab.id ? 'nav-link-active' : ''
                                        }`}
                                >
                                    <tab.icon className="w-4 h-4" />
                                    <span>{tab.label}</span>
                                </button>
                            ))}
                        </nav>

                        {/* Right side */}
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleLogout}
                                className="hidden sm:flex items-center gap-2 btn-ghost text-text-secondary hover:text-red-400"
                            >
                                <LogOut className="w-4 h-4" />
                                <span className="text-sm">Logout</span>
                            </button>

                            {/* Mobile menu button */}
                            <button
                                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                className="md:hidden p-2 rounded-xl hover:bg-surface-elevated transition-colors"
                            >
                                {mobileMenuOpen ? (
                                    <X className="w-6 h-6" />
                                ) : (
                                    <Menu className="w-6 h-6" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Mobile Menu */}
                {mobileMenuOpen && (
                    <div className="md:hidden border-t border-border bg-surface-elevated animate-slide-down">
                        <nav className="p-4 space-y-1">
                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => {
                                        setActiveTab(tab.id)
                                        setMobileMenuOpen(false)
                                    }}
                                    className={`w-full nav-link flex items-center gap-3 ${activeTab === tab.id ? 'nav-link-active' : ''
                                        }`}
                                >
                                    <tab.icon className="w-5 h-5" />
                                    <span>{tab.label}</span>
                                </button>
                            ))}
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center gap-3 px-4 py-2 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                                Logout
                            </button>
                        </nav>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto">
                <div className={activeTab === 'chat' ? 'h-[calc(100vh-4rem)]' : ''}>
                    {activeTab === 'chat' && <Chat />}
                    {activeTab === 'dashboard' && <Dashboard />}
                    {activeTab === 'recurring' && <RecurringExpenses />}
                    {activeTab === 'reports' && <Reports />}
                    {activeTab === 'receipts' && <Receipts />}
                </div>
            </main>

            {/* Mobile Bottom Nav */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface-elevated/95 backdrop-blur-2xl border-t border-border z-40">
                <div className="flex items-center justify-around py-2 px-2">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all duration-200 ${activeTab === tab.id
                                ? 'text-primary bg-primary/10'
                                : 'text-text-secondary'
                                }`}
                        >
                            <tab.icon className={`w-5 h-5 ${activeTab === tab.id ? 'scale-110' : ''} transition-transform`} />
                            <span className="text-xs font-medium">{tab.label}</span>
                        </button>
                    ))}
                </div>
            </nav>
        </div>
    )
}

export default App
