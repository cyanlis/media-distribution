import { Outlet, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, History, Github } from 'lucide-react';

export default function Layout() {
    const location = useLocation();
    const isHistory = location.pathname === '/history';

    return (
        <div className="min-h-screen bg-mesh">
            <header className="fixed top-0 left-0 right-0 z-50 glass-card rounded-none border-t-0 border-x-0">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center justify-between">
                        <motion.div 
                            className="flex items-center gap-3"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-purple-500 flex items-center justify-center">
                                <Sparkles className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h1 className="font-display font-bold text-xl gradient-text">
                                    AI内容创作助手
                                </h1>
                                <p className="text-xs text-dark-400">智能改写 · 一键分发</p>
                            </div>
                        </motion.div>

                        <nav className="flex items-center gap-2">
                            <Link
                                to="/"
                                className={`glass-button px-4 py-2 text-sm flex items-center gap-2 ${
                                    !isHistory ? 'bg-primary-500/20 border-primary-500/50' : ''
                                }`}
                            >
                                <Sparkles className="w-4 h-4" />
                                创作
                            </Link>
                            <Link
                                to="/history"
                                className={`glass-button px-4 py-2 text-sm flex items-center gap-2 ${
                                    isHistory ? 'bg-primary-500/20 border-primary-500/50' : ''
                                }`}
                            >
                                <History className="w-4 h-4" />
                                历史
                            </Link>
                        </nav>
                    </div>
                </div>
            </header>

            <main className="pt-24 pb-12 px-6">
                <div className="max-w-7xl mx-auto">
                    <Outlet />
                </div>
            </main>

            <footer className="fixed bottom-0 left-0 right-0 py-3 text-center text-dark-500 text-sm">
                <p>
                    Powered by{' '}
                    <span className="text-primary-400">阿里百炼</span>
                    {' '}· Qwen3.6-Plus
                </p>
            </footer>
        </div>
    );
}
