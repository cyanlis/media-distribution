import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, Trash2, Star, Search, Copy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { historyService } from '../services';
import { useAppStore, PlatformStyle, HistoryItem } from '../store/useAppStore';

const platformLabels: Record<PlatformStyle, string> = {
    xiaohongshu: '小红书',
    wechat: '公众号',
    weibo: '微博',
    douyin: '抖音',
};

export default function History() {
    const [searchKeyword, setSearchKeyword] = useState('');
    const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [activePlatform, setActivePlatform] = useState<PlatformStyle>('xiaohongshu');

    const fetchHistory = async () => {
        try {
            setLoading(true);
            const result = await historyService.getList(1, 50);
            setHistoryList(result.list);
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, []);

    const handleSearch = async () => {
        if (!searchKeyword.trim()) {
            fetchHistory();
            return;
        }
        try {
            setLoading(true);
            const results = await historyService.search(searchKeyword);
            setHistoryList(results);
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('确定要删除这条记录吗？')) return;
        try {
            await historyService.delete(id);
            setHistoryList(historyList.filter((item) => item.id !== id));
            toast.success('删除成功');
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const handleToggleFavorite = async (id: string, currentFavorite: boolean) => {
        try {
            await historyService.toggleFavorite(id, !currentFavorite);
            setHistoryList(
                historyList.map((item) =>
                    item.id === id ? { ...item, favorite: !currentFavorite } : item
                )
            );
            toast.success(currentFavorite ? '已取消收藏' : '已收藏');
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const handleCopy = (content: string) => {
        navigator.clipboard.writeText(content);
        toast.success('已复制到剪贴板');
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleString('zh-CN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <div className="space-y-6">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card p-4"
            >
                <div className="flex gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
                        <input
                            type="text"
                            value={searchKeyword}
                            onChange={(e) => setSearchKeyword(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                            placeholder="搜索历史记录..."
                            className="glass-input w-full pl-10 pr-4 py-2.5 text-sm"
                        />
                    </div>
                    <button onClick={handleSearch} className="glass-button px-4 py-2 text-sm">
                        搜索
                    </button>
                </div>
            </motion.div>

            {loading ? (
                <div className="text-center py-16">
                    <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-dark-400">加载中...</p>
                </div>
            ) : historyList.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-16"
                >
                    <Clock className="w-12 h-12 mx-auto mb-4 text-dark-600" />
                    <p className="text-dark-400">暂无历史记录</p>
                </motion.div>
            ) : (
                <div className="space-y-4">
                    {historyList.map((item, index) => (
                        <motion.div
                            key={item.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="glass-card p-4"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs text-dark-500">
                                            {formatDate(item.createdAt)}
                                        </span>
                                        {item.sourceUrl && (
                                            <a
                                                href={item.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-primary-400 hover:text-primary-300"
                                            >
                                                <ExternalLink className="w-3 h-3" />
                                            </a>
                                        )}
                                    </div>
                                    <p className="text-sm text-dark-300 line-clamp-2">
                                        {item.originalText.slice(0, 100)}...
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleToggleFavorite(item.id, item.favorite)}
                                        className={`p-2 rounded-lg transition-colors ${
                                            item.favorite
                                                ? 'text-yellow-500 bg-yellow-500/10'
                                                : 'text-dark-500 hover:text-yellow-500 hover:bg-yellow-500/10'
                                        }`}
                                    >
                                        <Star
                                            className={`w-4 h-4 ${item.favorite ? 'fill-current' : ''}`}
                                        />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(item.id)}
                                        className="p-2 rounded-lg text-dark-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <button
                                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                                className="text-sm text-primary-400 hover:text-primary-300"
                            >
                                {expandedId === item.id ? '收起' : '查看详情'}
                            </button>

                            {expandedId === item.id && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    className="mt-4"
                                >
                                    <div className="flex gap-2 mb-3">
                                        {(['xiaohongshu', 'wechat', 'weibo', 'douyin'] as PlatformStyle[]).map(
                                            (platform) => (
                                                <button
                                                    key={platform}
                                                    onClick={() => setActivePlatform(platform)}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                                        activePlatform === platform
                                                            ? `platform-${platform} tab-active border`
                                                            : 'text-dark-400 hover:text-white'
                                                    }`}
                                                >
                                                    {platformLabels[platform]}
                                                </button>
                                            )
                                        )}
                                    </div>

                                    {item.rewrites[activePlatform] && (
                                        <div>
                                            <div className="flex justify-end mb-2">
                                                <button
                                                    onClick={() => handleCopy(item.rewrites[activePlatform])}
                                                    className="glass-button px-3 py-1 text-xs"
                                                >
                                                    <Copy className="w-3 h-3 mr-1 inline" />
                                                    复制
                                                </button>
                                            </div>
                                            <div
                                                className={`content-area platform-${activePlatform} text-sm`}
                                            >
                                                {item.rewrites[activePlatform]}
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}
