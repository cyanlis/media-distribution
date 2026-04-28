import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Loader2, Video, Copy, Check, Sparkles, Image as ImageIcon, Film, Play, Pause, Volume2, Eye, Heart, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppStore, PlatformStyle } from '../store/useAppStore';
import { videoService, rewriteService, imageService, frameService, ImageResult, FrameResult } from '../services';

const platformTabs: { key: PlatformStyle; label: string; icon: string; color: string }[] = [
    { key: 'xiaohongshu', label: '小红书', icon: '📕', color: '#FF2442' },
    { key: 'wechat', label: '公众号', icon: '📰', color: '#07C160' },
    { key: 'weibo', label: '微博', icon: '📢', color: '#E6162D' },
    { key: 'douyin', label: '抖音', icon: '🎬', color: '#000000' },
];

export default function Home() {
    const [url, setUrl] = useState('');
    const [copied, setCopied] = useState<string | null>(null);
    const [coverImages, setCoverImages] = useState<Record<PlatformStyle, ImageResult | null>>({
        xiaohongshu: null,
        wechat: null,
        weibo: null,
        douyin: null,
    });
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    const [videoFrames, setVideoFrames] = useState<FrameResult[]>([]);
    const [selectedFrameForInsert, setSelectedFrameForInsert] = useState<string | null>(null);
    const [insertedImagePositions, setInsertedImagePositions] = useState<Record<PlatformStyle, number[]>>({
        xiaohongshu: [],
        wechat: [],
        weibo: [],
        douyin: [],
    });
    const [generatingPlatform, setGeneratingPlatform] = useState<PlatformStyle | null>(null);
    const [isPlayingVideo, setIsPlayingVideo] = useState(false);
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const [audioProgress, setAudioProgress] = useState(0);
    const videoRef = useRef<HTMLVideoElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    
    const {
        videoInfo,
        transcription,
        rewrites,
        activeTab,
        isLoading,
        loadingMessage,
        setVideoInfo,
        setTranscription,
        setRewrites,
        setActiveTab,
        setLoading,
        reset,
    } = useAppStore();

    const handleProcess = async () => {
        if (!url.trim()) {
            toast.error('请输入B站视频链接');
            return;
        }

        if (!url.includes('bilibili.com/video/')) {
            toast.error('请输入正确的B站视频链接');
            return;
        }

        reset();
        setLoading(true, '正在获取视频信息...');

        try {
            const result = await videoService.processVideo(url);
            setVideoInfo(result.videoInfo);
            setTranscription(result.transcription);

            if (!result.transcription.text) {
                toast.error('未能获取视频文字内容');
                setLoading(false);
                return;
            }

            toast.success('视频处理完成！请选择平台生成内容');
        } catch (error: any) {
            toast.error(error.message || '处理失败');
        } finally {
            setLoading(false);
        }
    };

    const handleGeneratePlatform = async (platform: PlatformStyle) => {
        if (!transcription?.text) {
            toast.error('请先处理视频获取内容');
            return;
        }

        setGeneratingPlatform(platform);
        setLoading(true, `正在生成${platformTabs.find(t => t.key === platform)?.label}内容...`);

        try {
            const result = await rewriteService.rewriteSingle(transcription.text, platform);
            setRewrites(prev => ({ ...prev, [platform]: result }));
            toast.success(`${platformTabs.find(t => t.key === platform)?.label}内容生成完成！`);
        } catch (error: any) {
            toast.error(error.message || '生成失败');
        } finally {
            setLoading(false);
            setGeneratingPlatform(null);
        }
    };

    const handleGenerateAll = async () => {
        if (!transcription?.text) {
            toast.error('请先处理视频获取内容');
            return;
        }

        setLoading(true, '正在生成所有平台内容...');

        try {
            const rewriteResults = await rewriteService.rewriteBatch(
                transcription.text,
                ['xiaohongshu', 'wechat', 'weibo', 'douyin'],
                url,
                videoInfo?.title
            );

            setRewrites(rewriteResults);
            toast.success('所有平台内容生成完成！');
        } catch (error: any) {
            toast.error(error.message || '生成失败');
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateImage = async (platform: PlatformStyle) => {
        if (!videoInfo?.title) {
            toast.error('请先处理视频');
            return;
        }

        setIsGeneratingImage(true);
        try {
            const result = await imageService.generateImage(videoInfo.title, platform);
            setCoverImages(prev => ({ ...prev, [platform]: result }));
            toast.success('配图生成成功！');
        } catch (error: any) {
            toast.error(error.message || '生成配图失败');
        } finally {
            setIsGeneratingImage(false);
        }
    };

    const handleToggleVideo = () => {
        if (videoRef.current) {
            if (isPlayingVideo) {
                videoRef.current.pause();
            } else {
                videoRef.current.play();
            }
            setIsPlayingVideo(!isPlayingVideo);
        }
    };

    const handleToggleAudio = () => {
        if (audioRef.current) {
            if (isPlayingAudio) {
                audioRef.current.pause();
            } else {
                audioRef.current.play();
            }
            setIsPlayingAudio(!isPlayingAudio);
        }
    };

    const handleAudioTimeUpdate = () => {
        if (audioRef.current) {
            const progress = (audioRef.current.currentTime / audioRef.current.duration) * 100;
            setAudioProgress(progress);
        }
    };

    const formatNumber = (num: number) => {
        if (num >= 10000) {
            return (num / 10000).toFixed(1) + '万';
        }
        return num.toLocaleString();
    };

    const handleCopyImage = async (imageUrl: string) => {
        try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            await navigator.clipboard.write([
                new ClipboardItem({
                    [blob.type]: blob,
                }),
            ]);
            toast.success('图片已复制到剪贴板');
        } catch (error) {
            window.open(imageUrl, '_blank');
            toast.success('已在新窗口打开图片');
        }
    };

    const handleExtractFrames = async () => {
        if (!videoInfo?.bvid) {
            toast.error('请先处理视频');
            return;
        }

        try {
            toast.loading('正在提取视频关键帧...');
            
            const result = await frameService.extractFrames(
                videoInfo.videoUrl || url,
                videoInfo.bvid,
                transcription.text
            );

            setVideoFrames(result.allFrames);
            
            if (result.bestFrame) {
                setSelectedFrameForInsert(result.bestFrame.url);
            }

            toast.dismiss();
            toast.success(`成功提取 ${result.allFrames.length} 个关键帧`);
        } catch (error: any) {
            toast.dismiss();
            toast.error(error.message || '提取关键帧失败');
        }
    };

    const handleInsertImageAtPosition = (platform: PlatformStyle, position: number, imageUrl: string) => {
        setInsertedImagePositions(prev => ({
            ...prev,
            [platform]: [...(prev[platform] || []), position],
        }));
        
        setSelectedFrameForInsert(imageUrl);
        toast.success('已标记图片插入位置');
    };

    const generatePlatformHtmlWithImages = (content: string, platform: PlatformStyle): string => {
        let htmlContent = generatePlatformHtml(content, platform);
        
        if (selectedFrameForInsert && insertedImagePositions[platform]?.length > 0) {
            const lines = content.split('\n').filter(line => line.trim());
            let imageIndex = 0;
            
            insertedImagePositions[platform].forEach((pos) => {
                if (pos < lines.length && selectedFrameForInsert) {
                    const imgTag = `<div style="margin: 16px 0; text-align: center;">
                        <img src="${selectedFrameForInsert}" style="max-width: 100%; border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.1);" alt="配图" />
                    </div>`;
                    
                    htmlContent = htmlContent.replace(
                        /<p[^>]*>[\s\S]*?<\/p>/,
                        (match, index) => {
                            if (index === pos - 1) {
                                return match + imgTag;
                            }
                            return match;
                        }
                    );
                    imageIndex++;
                }
            });
        }
        
        if (coverImages[platform]?.url) {
            const coverImg = `<div style="margin-bottom: 20px; text-align: center;">
                <img src="${coverImages[platform].url}" style="max-width: 100%; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.15);" alt="封面" />
            </div>`;
            htmlContent = coverImg + htmlContent;
        }
        
        return htmlContent;
    };

    const handleCopy = async (content: string, platform: PlatformStyle) => {
        try {
            const htmlContent = generatePlatformHtmlWithImages(content, platform);
            await navigator.clipboard.write([
                new ClipboardItem({
                    'text/html': new Blob([htmlContent], { type: 'text/html' }),
                    'text/plain': new Blob([content], { type: 'text/plain' }),
                }),
            ]);
            setCopied(platform);
            toast.success('已复制到剪贴板（含配图），可直接粘贴');
            setTimeout(() => setCopied(null), 2000);
        } catch (err) {
            navigator.clipboard.writeText(content);
            toast.success('已复制文本内容');
        }
    };

    const generatePlatformHtml = (content: string, platform: PlatformStyle): string => {
        switch (platform) {
            case 'xiaohongshu':
                return generateXiaohongshuHtml(content);
            case 'wechat':
                return generateWechatHtml(content);
            case 'weibo':
                return generateWeiboHtml(content);
            case 'douyin':
                return generateDouyinHtml(content);
            default:
                return content;
        }
    };

    const generateXiaohongshuHtml = (content: string): string => {
        const lines = content.split('\n').filter(line => line.trim());
        let html = '';
        
        lines.forEach((line) => {
            const trimmed = line.trim();
            
            if (trimmed.startsWith('【') && trimmed.includes('】')) {
                html += `<h2 style="margin: 16px 0 12px 0; font-size: 18px; font-weight: 700; color: #333;">📌 ${trimmed.replace(/【|】/g, '')}</h2>`;
            } else if (trimmed.startsWith('✨') || trimmed.startsWith('📝') || trimmed.startsWith('💬') || trimmed.startsWith('📌')) {
                html += `<h3 style="margin: 14px 0 8px 0; font-size: 15px; font-weight: 600; color: #444;">${trimmed}</h3>`;
            } else if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
                html += `<p style="margin: 6px 0; padding-left: 12px; font-size: 14px; color: #666; line-height: 1.7; border-left: 3px solid #FF2442;">${trimmed.replace(/^[•-]\s*/, '')}</p>`;
            } else if (trimmed.startsWith('#')) {
                html += `<p style="margin: 8px 0; font-size: 14px; color: #FF2442; font-weight: 500;">${trimmed}</p>`;
            } else if (!trimmed.startsWith('要求：') && !trimmed.startsWith('- ')) {
                html += `<p style="margin: 6px 0; font-size: 14px; color: #333; line-height: 1.7;">${trimmed}</p>`;
            }
        });

        return `<section style="padding: 20px 16px; background: linear-gradient(135deg, #FFF5F5 0%, #FFF 100%); border-radius: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
${html}
<p style="margin-top: 16px; padding-top: 12px; border-top: 1px dashed #FFE4E4; font-size: 12px; color: #999; text-align: center;">— 小红书爆款内容 —</p>
</section>`;
    };

    const generateWechatHtml = (content: string): string => {
        const lines = content.split('\n').filter(line => line.trim());
        let html = '';
        
        lines.forEach((line) => {
            const trimmed = line.trim();
            
            if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
                html += `<h2 style="margin: 16px 0 12px 0; text-align: center; font-size: 17px; font-weight: 700; color: #333;">${trimmed.replace(/\*\*/g, '')}</h2>`;
            } else if (trimmed.match(/^[一二三四五六七八九十]+[、.．]/)) {
                html += `<h3 style="margin: 20px 0 12px 0; padding: 12px 16px; background: linear-gradient(90deg, #07C160 0%, #06AD56 100%); color: #fff; font-size: 16px; font-weight: 600; border-radius: 8px;">${trimmed}</h3>`;
            } else if (trimmed.match(/^[0-9]+[、.．]/)) {
                html += `<h4 style="margin: 16px 0 8px 0; padding-left: 12px; border-left: 4px solid #07C160; font-size: 15px; font-weight: 600; color: #333;">${trimmed}</h4>`;
            } else if (trimmed.startsWith('>')) {
                html += `<blockquote style="margin: 12px 0; padding: 12px 16px; background: #F0F9F4; border-left: 4px solid #07C160; color: #666; font-size: 14px; font-style: italic; border-radius: 4px;">${trimmed.replace(/^>\s*/, '')}</blockquote>`;
            } else if (trimmed === '---') {
                html += `<hr style="margin: 16px 0; border: none; border-top: 1px solid #eee;"/>`;
            } else if (trimmed.startsWith('📌')) {
                html += `<p style="margin: 12px 0; text-align: center; font-size: 12px; color: #999;">${trimmed}</p>`;
            } else if (!trimmed.startsWith('要求：') && !trimmed.startsWith('- ')) {
                html += `<p style="margin: 10px 0; font-size: 15px; color: #3F3F3F; line-height: 1.8; text-align: justify;">${trimmed}</p>`;
            }
        });

        return `<section style="padding: 24px 20px; background: #fff; font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;">
${html}
<p style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #eee; font-size: 12px; color: #999; text-align: center;">— END —</p>
</section>`;
    };

    const generateWeiboHtml = (content: string): string => {
        const lines = content.split('\n').filter(line => line.trim());
        let html = '';
        
        lines.forEach((line) => {
            const trimmed = line.trim();
            
            if (trimmed.startsWith('要求：') || trimmed.startsWith('- ')) {
                return;
            }
            
            if (trimmed.startsWith('#')) {
                const parts = trimmed.split(/(\s+)/);
                parts.forEach(part => {
                    if (part.startsWith('#')) {
                        html += `<span style="color: #E6162D; font-weight: 500;">${part}</span>`;
                    } else {
                        html += `<span style="color: #666;">${part}</span>`;
                    }
                });
                html += '<br/>';
            } else if (trimmed.startsWith('💡') || trimmed.startsWith('👉')) {
                html += `<p style="margin: 8px 0; font-size: 14px; color: #333; font-weight: 500;">${trimmed}</p>`;
            } else if (trimmed.startsWith('•')) {
                html += `<p style="margin: 4px 0; padding-left: 10px; font-size: 14px; color: #666; border-left: 2px solid #E6162D;">${trimmed.replace(/^[•]\s*/, '')}</p>`;
            } else {
                html += `<p style="margin: 4px 0; font-size: 14px; color: #333; line-height: 1.6;">${trimmed}</p>`;
            }
        });

        return `<section style="padding: 16px; background: #fff; font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 14px; line-height: 1.8; color: #333;">
${html}
</section>`;
    };

    const generateDouyinHtml = (content: string): string => {
        const lines = content.split('\n').filter(line => line.trim());
        let html = '';
        
        lines.forEach((line) => {
            const trimmed = line.trim();
            
            if (trimmed.startsWith('要求：') || trimmed.startsWith('- ')) {
                return;
            }
            
            if (trimmed.startsWith('【') && trimmed.includes('】')) {
                html += `<h2 style="display: inline-block; margin: 12px 0; padding: 8px 16px; background: #fff; color: #000; font-size: 15px; font-weight: 700; border-radius: 6px;">${trimmed.replace(/【|】/g, '')}</h2>`;
            } else if (trimmed.startsWith('📷') || trimmed.startsWith('')) {
                html += `<h3 style="margin: 12px 0; padding: 10px 14px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #fff; font-size: 14px; font-weight: 600; border-radius: 8px;">${trimmed}</h3>`;
            } else if (trimmed.startsWith('🎵') || trimmed.startsWith('🔊')) {
                html += `<p style="margin: 8px 0; padding: 8px 12px; background: #3a3a3a; color: #ccc; font-size: 13px; border-radius: 4px;">${trimmed}</p>`;
            } else if (trimmed.startsWith('景别：') || trimmed.startsWith('运镜：') || trimmed.startsWith('台词：')) {
                const parts = trimmed.split('：');
                html += `<p style="margin: 4px 0; padding-left: 12px; font-size: 13px; color: #888;"><span style="color: #666;">${parts[0]}：</span><span style="color: #aaa;">${parts.slice(1).join('：')}</span></p>`;
            } else {
                html += `<p style="margin: 4px 0; font-size: 13px; color: #aaa; line-height: 1.6;">${trimmed}</p>`;
            }
        });

        return `<section style="padding: 20px 16px; background: linear-gradient(180deg, #1a1a1a 0%, #2d2d2d 100%); border-radius: 12px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">
${html}
<p style="margin-top: 12px; font-size: 12px; color: #555; text-align: center;">🎵 抖音短视频脚本</p>
</section>`;
    };

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const renderPlatformContent = (platform: PlatformStyle, content: string, imageUrl?: string) => {
        switch (platform) {
            case 'xiaohongshu':
                return <XiaohongshuContent content={content} imageUrl={imageUrl} />;
            case 'wechat':
                return <WechatContent content={content} imageUrl={imageUrl} />;
            case 'weibo':
                return <WeiboContent content={content} imageUrl={imageUrl} />;
            case 'douyin':
                return <DouyinContent content={content} imageUrl={imageUrl} />;
            default:
                return <div className="whitespace-pre-wrap">{content}</div>;
        }
    };

    return (
        <div className="space-y-8">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="glass-card p-6"
            >
                <div className="flex items-center gap-3 mb-4">
                    <Video className="w-5 h-5 text-primary-400" />
                    <h2 className="font-display font-semibold text-lg">输入B站视频链接</h2>
                </div>

                <div className="flex gap-3">
                    <input
                        type="text"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleProcess()}
                        placeholder="https://www.bilibili.com/video/BV..."
                        className="glass-input flex-1 px-4 py-3 text-base"
                        disabled={isLoading}
                    />
                    <button
                        onClick={handleProcess}
                        disabled={isLoading}
                        className="glass-button px-6 py-3 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                处理中
                            </>
                        ) : (
                            <>
                                <Search className="w-4 h-4" />
                                开始处理
                            </>
                        )}
                    </button>
                </div>

                {loadingMessage && (
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-3 text-sm text-primary-400"
                    >
                        {loadingMessage}
                    </motion.p>
                )}
            </motion.div>

            {videoInfo && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 }}
                    className="glass-card overflow-hidden"
                >
                    <div className="relative">
                        <div className="relative aspect-video bg-dark-800 rounded-t-xl overflow-hidden group">
                            {videoInfo.videoUrl ? (
                                <>
                                    <video
                                        ref={videoRef}
                                        src={videoInfo.videoUrl}
                                        className="w-full h-full object-contain"
                                        poster={videoInfo.cover}
                                        onPlay={() => setIsPlayingVideo(true)}
                                        onPause={() => setIsPlayingVideo(false)}
                                        onEnded={() => setIsPlayingVideo(false)}
                                        controls={isPlayingVideo}
                                    />
                                    {!isPlayingVideo && (
                                        <>
                                            <img
                                                src={videoInfo.cover}
                                                alt={videoInfo.title}
                                                className="absolute inset-0 w-full h-full object-cover"
                                            />
                                            <button
                                                onClick={handleToggleVideo}
                                                className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors"
                                            >
                                                <div className="w-16 h-16 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center transition-transform hover:scale-110 shadow-lg">
                                                    <Play className="w-7 h-7 text-primary-500 ml-1" />
                                                </div>
                                            </button>
                                        </>
                                    )}
                                </>
                            ) : (
                                <>
                                    <img
                                        src={videoInfo.cover}
                                        alt={videoInfo.title}
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                        <a
                                            href={`https://www.bilibili.com/video/${videoInfo.bvid}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 px-4 py-2 bg-white/90 backdrop-blur-sm rounded-lg text-sm font-medium hover:bg-white transition-colors"
                                        >
                                            <Play className="w-4 h-4 text-primary-500" />
                                            在B站观看
                                        </a>
                                    </div>
                                </>
                            )}

                            <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/70 backdrop-blur-sm rounded text-xs text-white font-medium pointer-events-none">
                                {formatDuration(videoInfo.duration)}
                            </div>

                            <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
                                <span className="px-2 py-1 bg-red-500/90 backdrop-blur-sm rounded text-xs text-white font-medium">
                                    B站视频
                                </span>
                                {videoInfo.videoUrl && (
                                    <span className="px-2 py-1 bg-green-500/90 backdrop-blur-sm rounded text-xs text-white font-medium">
                                        已下载
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="p-5">
                            <h2 className="font-display font-bold text-xl mb-3 text-white leading-snug">
                                {videoInfo.title}
                            </h2>

                            <div className="flex items-center gap-4 mb-4 text-sm text-dark-400">
                                <div className="flex items-center gap-1.5">
                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                                        {videoInfo.author?.charAt(0) || 'U'}
                                    </div>
                                    <span className="text-dark-300 font-medium">{videoInfo.author}</span>
                                </div>
                                
                                {(videoInfo.viewCount || videoInfo.likeCount || videoInfo.danmakuCount) && (
                                    <div className="flex items-center gap-3 ml-auto">
                                        {videoInfo.viewCount ? (
                                            <span className="flex items-center gap-1">
                                                <Eye className="w-3.5 h-3.5" />
                                                {formatNumber(videoInfo.viewCount)}
                                            </span>
                                        ) : null}
                                        {videoInfo.likeCount ? (
                                            <span className="flex items-center gap-1">
                                                <Heart className="w-3.5 h-3.5" />
                                                {formatNumber(videoInfo.likeCount)}
                                            </span>
                                        ) : null}
                                        {videoInfo.danmakuCount ? (
                                            <span className="flex items-center gap-1">
                                                <MessageSquare className="w-3.5 h-3.5" />
                                                {formatNumber(videoInfo.danmakuCount)}
                                            </span>
                                        ) : null}
                                    </div>
                                )}
                            </div>

                            {videoInfo.description && (
                                <p className="text-dark-400 text-sm leading-relaxed mb-4 line-clamp-2">
                                    {videoInfo.description}
                                </p>
                            )}

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                {videoInfo.videoUrl && (
                                    <div className="bg-dark-700/50 rounded-xl p-3 flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                                            <Film className="w-5 h-5 text-blue-400" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-medium text-dark-200 truncate">视频文件</p>
                                            <p className="text-xs text-dark-500">已下载 · 点击上方播放</p>
                                        </div>
                                    </div>
                                )}
                                {videoInfo.audioUrl && (
                                    <div className="bg-dark-700/50 rounded-xl p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded bg-primary-500/20 flex items-center justify-center flex-shrink-0">
                                                    <Volume2 className="w-3.5 h-3.5 text-primary-400" />
                                                </div>
                                                <span className="text-sm font-medium text-dark-200">音频文件</span>
                                            </div>
                                            <button
                                                onClick={handleToggleAudio}
                                                className="w-7 h-7 rounded-full bg-primary-500/20 hover:bg-primary-500/30 flex items-center justify-center transition-colors"
                                            >
                                                {isPlayingAudio ? (
                                                    <Pause className="w-3 h-3 text-primary-400" />
                                                ) : (
                                                    <Play className="w-3 h-3 text-primary-400 ml-0.5" />
                                                )}
                                            </button>
                                        </div>
                                        <audio
                                            ref={audioRef}
                                            src={videoInfo.audioUrl}
                                            onTimeUpdate={handleAudioTimeUpdate}
                                            onEnded={() => setIsPlayingAudio(false)}
                                            className="hidden"
                                        />
                                        <div className="h-1 bg-dark-600 rounded-full overflow-hidden cursor-pointer"
                                            onClick={(e) => {
                                                if (audioRef.current) {
                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                    const x = e.clientX - rect.left;
                                                    const percent = x / rect.width;
                                                    audioRef.current.currentTime = percent * audioRef.current.duration;
                                                }
                                            }}
                                        >
                                            <div 
                                                className="h-full bg-gradient-to-r from-primary-500 to-purple-500 transition-all duration-300"
                                                style={{ width: `${audioProgress}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2 text-xs text-dark-500">
                                <span>BVID: {videoInfo.bvid}</span>
                                <span>·</span>
                                <a 
                                    href={`https://www.bilibili.com/video/${videoInfo.bvid}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-primary-400 hover:text-primary-300 transition-colors"
                                >
                                    打开原视频 →
                                </a>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}

            {transcription?.text && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                    className="glass-card p-6"
                >
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-display font-semibold flex items-center gap-2">
                            <span className="text-primary-400">原文内容</span>
                            <span className="text-xs text-dark-500 font-normal">
                                ({transcription.text.length} 字)
                            </span>
                        </h3>
                        <button
                            onClick={handleGenerateAll}
                            disabled={isLoading}
                            className="px-4 py-2 bg-gradient-to-r from-primary-500 to-purple-500 text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                        >
                            {isLoading ? '生成中...' : '一键生成全部平台'}
                        </button>
                    </div>
                    <div className="content-area text-dark-300 text-sm max-h-60 overflow-y-auto mb-4">
                        {transcription.text}
                    </div>
                    
                    <div className="border-t border-dark-700 pt-4">
                        <p className="text-sm text-dark-400 mb-3">选择平台单独生成：</p>
                        <div className="flex flex-wrap gap-2">
                            {platformTabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    onClick={() => handleGeneratePlatform(tab.key)}
                                    disabled={isLoading || generatingPlatform === tab.key}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                                        rewrites[tab.key]
                                            ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                            : 'bg-dark-700/50 text-dark-300 hover:bg-dark-700 hover:text-white'
                                    } disabled:opacity-50`}
                                    style={rewrites[tab.key] ? {} : { borderColor: tab.color + '40' }}
                                >
                                    <span>{tab.icon}</span>
                                    <span>{tab.label}</span>
                                    {generatingPlatform === tab.key && (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                    )}
                                    {rewrites[tab.key] && !generatingPlatform && (
                                        <Check className="w-3 h-3" />
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                </motion.div>
            )}

            {rewrites.xiaohongshu && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                    className="glass-card p-6"
                >
                    <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
                        {platformTabs.map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`px-5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${
                                    activeTab === tab.key
                                        ? 'text-white shadow-lg'
                                        : 'text-dark-400 hover:text-white hover:bg-dark-700/50'
                                }`}
                                style={activeTab === tab.key ? { backgroundColor: tab.color } : {}}
                            >
                                <span>{tab.icon}</span>
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <AnimatePresence mode="wait">
                        {rewrites[activeTab] && (
                            <motion.div
                                key={activeTab}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3 text-sm text-dark-400">
                                        <span className="px-2 py-1 bg-dark-700/50 rounded-md">
                                            {rewrites[activeTab]!.metadata.wordCount} 字
                                        </span>
                                        <span>·</span>
                                        <span>
                                            预计阅读 {rewrites[activeTab]!.metadata.estimatedReadTime} 分钟
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handleGenerateImage(activeTab)}
                                            disabled={isGeneratingImage}
                                            className="flex items-center gap-2 px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 rounded-lg transition-all text-sm font-medium disabled:opacity-50"
                                        >
                                            {isGeneratingImage ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                    生成中
                                                </>
                                            ) : (
                                                <>
                                                    <ImageIcon className="w-4 h-4" />
                                                    AI配图
                                                </>
                                            )}
                                        </button>
                                        <button
                                            onClick={handleExtractFrames}
                                            className="flex items-center gap-2 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg transition-all text-sm font-medium"
                                        >
                                            <Film className="w-4 h-4" />
                                            视频截图
                                        </button>
                                        <button
                                            onClick={() => handleCopy(rewrites[activeTab]!.content, activeTab)}
                                            className="flex items-center gap-2 px-4 py-2 bg-primary-500/20 hover:bg-primary-500/30 text-primary-400 rounded-lg transition-all text-sm font-medium"
                                        >
                                            {copied === activeTab ? (
                                                <>
                                                    <Check className="w-4 h-4" />
                                                    已复制
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="w-4 h-4" />
                                                    一键复制
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                                
                                {coverImages[activeTab] && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mb-4 p-3 bg-dark-700/30 rounded-xl"
                                    >
                                        <div className="flex items-start gap-4">
                                            <img
                                                src={coverImages[activeTab]!.url}
                                                alt="AI生成的配图"
                                                className="w-40 h-40 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                                                onClick={() => handleCopyImage(coverImages[activeTab]!.url)}
                                            />
                                            <div className="flex-1">
                                                <p className="text-sm text-dark-300 mb-2">AI生成的配图</p>
                                                <p className="text-xs text-dark-500 mb-3 line-clamp-2">
                                                    {coverImages[activeTab]!.prompt}
                                                </p>
                                                <button
                                                    onClick={() => handleCopyImage(coverImages[activeTab]!.url)}
                                                    className="text-xs text-primary-400 hover:text-primary-300"
                                                >
                                                    点击图片或此处复制
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                                
                                {videoFrames.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mb-4 p-4 bg-dark-700/30 rounded-xl"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <p className="text-sm text-dark-300 font-medium">📹 视频关键帧（点击选择插入）</p>
                                            <span className="text-xs text-dark-500">{videoFrames.length} 帧</span>
                                        </div>
                                        <div className="grid grid-cols-5 gap-2">
                                            {videoFrames.map((frame, index) => (
                                                <button
                                                    key={index}
                                                    onClick={() => {
                                                        setSelectedFrameForInsert(frame.url);
                                                        toast.success(`已选择第${index + 1}帧 (${frame.timestamp}s)`);
                                                    }}
                                                    className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all ${
                                                        selectedFrameForInsert === frame.url 
                                                            ? 'border-primary-400 ring-2 ring-primary-400/30' 
                                                            : 'border-transparent hover:border-dark-500'
                                                    }`}
                                                >
                                                    <img
                                                        src={frame.url}
                                                        alt={`第${index + 1}帧`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-1 py-0.5">
                                                        {frame.timestamp}s
                                                    </div>
                                                    {selectedFrameForInsert === frame.url && (
                                                        <div className="absolute top-1 right-1 w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center">
                                                            <Check className="w-3 h-3 text-white" />
                                                        </div>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                        {selectedFrameForInsert && (
                                            <div className="mt-3 flex items-center gap-2">
                                                <button
                                                    onClick={() => handleInsertImageAtPosition(activeTab, 0, selectedFrameForInsert)}
                                                    className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-xs transition-all"
                                                >
                                                    插入到开头
                                                </button>
                                                <button
                                                    onClick={() => handleInsertImageAtPosition(activeTab, 3, selectedFrameForInsert)}
                                                    className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-xs transition-all"
                                                >
                                                    插入到第3段后
                                                </button>
                                                <button
                                                    onClick={() => handleInsertImageAtPosition(activeTab, -1, selectedFrameForInsert)}
                                                    className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-xs transition-all"
                                                >
                                                    插入到结尾
                                                </button>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                                
                                <div ref={contentRef} className="platform-preview">
                                    {renderPlatformContent(activeTab, rewrites[activeTab]!.content, coverImages[activeTab]?.url || selectedFrameForInsert)}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            )}

            {!videoInfo && !isLoading && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-center py-16"
                >
                    <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-primary-500/20 to-purple-500/20 flex items-center justify-center">
                        <Sparkles className="w-10 h-10 text-primary-400" />
                    </div>
                    <h3 className="font-display font-semibold text-xl mb-2 text-dark-300">
                        开始创作
                    </h3>
                    <p className="text-dark-500 max-w-md mx-auto">
                        输入B站视频链接，AI将自动提取内容并改写为适合不同平台的风格
                    </p>
                </motion.div>
            )}
        </div>
    );
}

function XiaohongshuContent({ content, imageUrl }: { content: string; imageUrl?: string }) {
    const lines = content.split('\n').filter(line => line.trim());
    const imageInserted = React.useRef(false);
    
    return (
        <div className="xiaohongshu-preview p-5 rounded-xl" style={{
            background: 'linear-gradient(135deg, #FFF5F5 0%, #FFF 100%)',
            border: '1px solid #FFE4E4',
        }}>
            {lines.map((line, index) => {
                const trimmed = line.trim();
                
                if (trimmed.includes('【配图位置】') || trimmed.includes('【配图】')) {
                    if (imageUrl && !imageInserted.current) {
                        imageInserted.current = true;
                        return (
                            <div key={index} className="my-4">
                                <img 
                                    src={imageUrl} 
                                    alt="配图" 
                                    className="w-full rounded-lg shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() => window.open(imageUrl, '_blank')}
                                />
                            </div>
                        );
                    }
                    return null;
                }
                
                if (trimmed.startsWith('【') && trimmed.includes('】')) {
                    return (
                        <h2 key={index} className="text-xl font-bold text-gray-800 mt-4 mb-3 first:mt-0 flex items-center gap-2">
                            <span className="text-2xl">📌</span>
                            {trimmed.replace(/【|】/g, '')}
                        </h2>
                    );
                }
                
                if (trimmed.startsWith('✨') || trimmed.startsWith('📝') || trimmed.startsWith('💬') || trimmed.startsWith('📌')) {
                    return (
                        <h3 key={index} className="text-base font-semibold text-gray-700 mt-4 mb-2 flex items-center gap-2">
                            {trimmed}
                        </h3>
                    );
                }
                
                if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
                    return (
                        <p key={index} className="my-1.5 pl-4 text-gray-600 text-sm leading-relaxed" style={{ borderLeft: '3px solid #FF2442' }}>
                            {trimmed.replace(/^[•-]\s*/, '')}
                        </p>
                    );
                }
                
                if (trimmed.startsWith('#')) {
                    return (
                        <p key={index} className="my-2 text-red-500 font-medium text-sm">
                            {trimmed}
                        </p>
                    );
                }
                
                if (trimmed.startsWith('要求：')) {
                    return null;
                }
                
                if (trimmed.startsWith('-') && !trimmed.startsWith('---')) {
                    return null;
                }
                
                if (index === 2 && !imageInserted.current && imageUrl) {
                    imageInserted.current = true;
                    return (
                        <React.Fragment key={index}>
                            <p className="my-2 text-gray-700 text-sm leading-relaxed">{trimmed}</p>
                            <div className="my-4">
                                <img 
                                    src={imageUrl} 
                                    alt="配图" 
                                    className="w-full rounded-lg shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() => window.open(imageUrl, '_blank')}
                                />
                            </div>
                        </React.Fragment>
                    );
                }
                
                return (
                    <p key={index} className="my-2 text-gray-700 text-sm leading-relaxed">
                        {trimmed}
                    </p>
                );
            })}
            <div className="mt-5 pt-4 border-t border-dashed border-red-200 text-center text-xs text-gray-400">
                — 小红书爆款内容 —
            </div>
        </div>
    );
}

function WechatContent({ content, imageUrl }: { content: string; imageUrl?: string }) {
    const lines = content.split('\n').filter(line => line.trim());
    const imageInserted = React.useRef(false);
    
    const cleanText = (text: string) => {
        return text
            .replace(/^#{1,6}\s*/, '')
            .replace(/^\*\*(.+?)\*\*$/, '$1')
            .replace(/\*\*(.+?)\*\*/g, '$1')
            .replace(/^\s*[-*+]\s*/, '')
            .trim();
    };

    return (
        <div className="wechat-preview p-6 bg-white rounded-xl" style={{
            boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
        }}>
            {lines.map((line, index) => {
                const trimmed = line.trim();
                const cleaned = cleanText(trimmed);
                
                if (trimmed.includes('【配图】') || trimmed.includes('【配图位置】')) {
                    if (imageUrl && !imageInserted.current) {
                        imageInserted.current = true;
                        return (
                            <div key={index} className="my-4">
                                <img 
                                    src={imageUrl} 
                                    alt="配图" 
                                    className="w-full rounded-lg shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() => window.open(imageUrl, '_blank')}
                                />
                            </div>
                        );
                    }
                    return null;
                }
                
                if (!cleaned || trimmed.startsWith('要求：') || (trimmed.startsWith('- ') && !trimmed.startsWith('---'))) {
                    return null;
                }
                
                if (/^#{2,}\s/.test(trimmed)) {
                    return (
                        <h2 key={index} className="text-center text-lg font-bold text-gray-800 mt-5 mb-4 first:mt-0" style={{
                            letterSpacing: '1px',
                        }}>
                            {cleaned}
                        </h2>
                    );
                }
                
                if (/^[一二三四五六七八九十]+[、.．]/.test(cleaned)) {
                    const sectionImage = !imageInserted.current && imageUrl ? (
                        <div className="mt-3 mb-2">
                            <img 
                                src={imageUrl} 
                                alt="配图" 
                                className="w-full rounded-lg shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                onClick={() => window.open(imageUrl, '_blank')}
                            />
                        </div>
                    ) : null;
                    if (sectionImage) imageInserted.current = true;
                    
                    return (
                        <div key={index}>
                            <div className="my-4 p-4 rounded-lg" style={{
                                background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                            }}>
                                <h3 className="font-semibold text-base text-green-800 flex items-center gap-2">
                                    <span className="w-6 h-6 bg-green-500 text-white rounded-full flex items-center justify-center text-xs">
                                        {cleaned.match(/[一二三四五六七八九十]+/)?.[0]}
                                    </span>
                                    {cleaned.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '')}
                                </h3>
                            </div>
                            {sectionImage}
                        </div>
                    );
                }

                if (/^[0-9]+[、.．]/.test(cleaned)) {
                    return (
                        <h4 key={index} className="my-3 pl-4 font-semibold text-gray-800 text-sm leading-relaxed" style={{
                            borderLeft: '4px solid #07C160',
                        }}>
                            {cleaned}
                        </h4>
                    );
                }
                
                if (trimmed.startsWith('>')) {
                    return (
                        <blockquote key={index} className="my-4 p-4 bg-gray-50 text-gray-600 text-sm rounded-lg italic" style={{
                            borderLeft: '4px solid #07C160',
                            position: 'relative',
                        }}>
                            <span className="absolute -left-1 top-0 text-4xl text-green-200">"</span>
                            {cleaned}
                        </blockquote>
                    );
                }
                
                if (trimmed === '---') {
                    return (
                        <hr key={index} className="my-5 border-t border-gray-200" style={{ borderStyle: 'dashed' }} />
                    );
                }
                
                return (
                    <p key={index} className="my-3 text-gray-700 text-sm leading-loose text-justify" style={{
                        letterSpacing: '0.5px',
                        lineHeight: '1.9',
                    }}>
                        {cleaned}
                    </p>
                );
            })}
            <div className="mt-6 pt-4 border-t border-gray-100 text-center text-xs text-gray-400">
                — END —
            </div>
        </div>
    );
}

function WeiboContent({ content, imageUrl }: { content: string; imageUrl?: string }) {
    const lines = content.split('\n').filter(line => line.trim());
    const imageInserted = React.useRef(false);
    
    return (
        <div className="weibo-preview p-5 bg-white rounded-xl border border-gray-100">
            {lines.map((line, index) => {
                const trimmed = line.trim();
                
                if (trimmed.includes('【配图】') || trimmed.includes('【配图位置】')) {
                    if (imageUrl && !imageInserted.current) {
                        imageInserted.current = true;
                        return (
                            <div key={index} className="my-3">
                                <img 
                                    src={imageUrl} 
                                    alt="配图" 
                                    className="w-full rounded-lg shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() => window.open(imageUrl, '_blank')}
                                />
                            </div>
                        );
                    }
                    return null;
                }
                
                if (trimmed.startsWith('要求：')) {
                    return null;
                }
                
                if (trimmed.startsWith('- ') && !trimmed.startsWith('---')) {
                    return null;
                }
                
                if (trimmed.startsWith('#')) {
                    const parts = trimmed.split(/(\s+)/);
                    return (
                        <p key={index} className="my-1">
                            {parts.map((part, i) => {
                                if (part.startsWith('#')) {
                                    return <span key={i} className="text-red-500 font-medium">{part}</span>;
                                }
                                return <span key={i} className="text-gray-500">{part}</span>;
                            })}
                        </p>
                    );
                }
                
                if (trimmed.startsWith('💡') || trimmed.startsWith('👉')) {
                    return (
                        <p key={index} className="my-2 text-gray-700 font-medium text-sm">
                            {trimmed}
                        </p>
                    );
                }
                
                if (trimmed.startsWith('•')) {
                    return (
                        <p key={index} className="my-1 pl-3 text-gray-600 text-sm" style={{ borderLeft: '2px solid #E6162D' }}>
                            {trimmed.replace(/^[•]\s*/, '')}
                        </p>
                    );
                }
                
                if (index === 1 && !imageInserted.current && imageUrl) {
                    imageInserted.current = true;
                    return (
                        <React.Fragment key={index}>
                            <p className="my-1 text-gray-800 text-sm leading-relaxed">{trimmed}</p>
                            <div className="my-3 grid grid-cols-3 gap-2">
                                <img src={imageUrl} alt="配图" className="rounded-lg cursor-pointer hover:opacity-90 transition-opacity aspect-square object-cover" onClick={() => window.open(imageUrl, '_blank')} />
                                <img src={imageUrl} alt="配图" className="rounded-lg cursor-pointer hover:opacity-90 transition-opacity aspect-square object-cover" onClick={() => window.open(imageUrl, '_blank')} />
                                <img src={imageUrl} alt="配图" className="rounded-lg cursor-pointer hover:opacity-90 transition-opacity aspect-square object-cover" onClick={() => window.open(imageUrl, '_blank')} />
                            </div>
                        </React.Fragment>
                    );
                }
                
                return (
                    <p key={index} className="my-1 text-gray-800 text-sm leading-relaxed">
                        {trimmed}
                    </p>
                );
            })}
        </div>
    );
}

function DouyinContent({ content, imageUrl }: { content: string; imageUrl?: string }) {
    const lines = content.split('\n').filter(line => line.trim());
    const scriptRows: { time: string; shot: string; scene: string; action: string; dialog: string }[] = [];
    let title = '';
    let bgm = '';
    let sfx = '';

    const parseMarkdownTable = (contentLines: string[]) => {
        const tableLines: string[][] = [];
        let headerParsed = false;
        let colIndexMap: Record<string, number> = {};
        
        for (const line of contentLines) {
            const trimmed = line.trim();
            
            if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue;
            
            const cells = trimmed.split('|').slice(1, -1).map(c => c.trim());
            
            if (/^[-:]+$/.test(cells.join(''))) continue;
            
            if (!headerParsed) {
                headerParsed = true;
                cells.forEach((col, idx) => {
                    const key = col.replace(/\s/g, '').toLowerCase();
                    if (key.includes('时间')) colIndexMap['time'] = idx;
                    else if (key.includes('景别')) colIndexMap['shot'] = idx;
                    else if (key.includes('运镜')) colIndexMap['scene'] = idx;
                    else if (key.includes('画面') || key.includes('动作') || key.includes('描述')) colIndexMap['action'] = idx;
                    else if (key.includes('台词') || key.includes('对话') || key.includes('内容')) colIndexMap['dialog'] = idx;
                });
                continue;
            }
            
            if (cells.length > 1) tableLines.push(cells);
        }

        tableLines.forEach(cells => {
            const row = {
                time: colIndexMap['time'] !== undefined ? (cells[colIndexMap['time']] || '') : '',
                shot: colIndexMap['shot'] !== undefined ? (cells[colIndexMap['shot']] || '') : '',
                scene: colIndexMap['scene'] !== undefined ? (cells[colIndexMap['scene']] || '') : '',
                action: colIndexMap['action'] !== undefined ? (cells[colIndexMap['action']] || '') : '',
                dialog: colIndexMap['dialog'] !== undefined ? (cells[colIndexMap['dialog']] || '') : '',
            };
            
            if (row.time || row.action || row.dialog) {
                scriptRows.push(row);
            }
        });

        return scriptRows.length > 0;
    };

    const hasMarkdownTable = lines.some(l => l.trim().startsWith('|') && l.trim().endsWith('|') && l.split('|').length >= 4);

    if (hasMarkdownTable) {
        parseMarkdownTable(lines);
        
        for (const line of lines) {
            const t = line.trim();
            if (t.startsWith('【') && t.includes('】')) title = t.replace(/【|】/g, '');
            if (t.startsWith('🎵') || t.toLowerCase().includes('bgm')) bgm = t;
            if (t.startsWith('🔊') || t.includes('音效')) sfx = t;
        }

        if (scriptRows.length === 0) {
            for (let i = 0; i < lines.length; i++) {
                const t = lines[i].trim();
                if (t.startsWith('|') && !/^[-:]+$/.test(t.replace(/[|]/g, ''))) {
                    const cells = t.split('|').slice(1, -1).map(c => c.trim());
                    if (cells.length >= 2 && !/^\s*[-|]+\s*$/.test(t)) {
                        const timeCell = cells[0] || '';
                        const timeMatch = timeCell.match(/(\d+)\s*[-–~]\s*(\d+)/);
                        scriptRows.push({
                            time: timeMatch ? `${timeMatch[1]}-${timeMatch[2]}秒` : timeCell,
                            shot: cells[1] || '',
                            scene: cells[2] || '',
                            action: cells.slice(3, -1).join(' ') || (cells[3] || ''),
                            dialog: cells[cells.length - 1] || ''
                        });
                    }
                }
            }
        }
    } else {
        let currentRow: { time: string; shot: string; scene: string; action: string; dialog: string } = {
            time: '', shot: '', scene: '', action: '', dialog: ''
        };

        const saveRow = () => {
            if (currentRow.dialog || currentRow.action) {
                scriptRows.push({ ...currentRow });
                currentRow = { time: '', shot: '', scene: '', action: '', dialog: '' };
            }
        };

        for (let i = 0; i < lines.length; i++) {
            const trimmed = lines[i].trim();
            
            if (!trimmed) continue;

            if (trimmed.startsWith('【') && trimmed.includes('】')) {
                title = trimmed.replace(/【|】/g, '');
                continue;
            }
            
            if (trimmed.startsWith('🎵') || trimmed.toLowerCase().includes('bgm')) {
                bgm = trimmed;
                continue;
            }
            
            if (trimmed.startsWith('🔊') || trimmed.includes('音效')) {
                sfx = trimmed;
                continue;
            }

            if (trimmed.startsWith('要求') || (trimmed.startsWith('- ') && !trimmed.startsWith('---'))) continue;
            if (trimmed === '---') continue;

            const timeMatch = trimmed.match(/(\d+)\s*[-–~]\s*(\d+)\s*(秒|s)/i);
            if (timeMatch) {
                if (currentRow.time || currentRow.action) saveRow();
                currentRow.time = `${timeMatch[1]}-${timeMatch[2]}${timeMatch[3]}`;
                const restOfLine = trimmed.replace(/.*?(\d+\s*[-–~]\s*\d+\s*(秒|s))/i, '').trim();
                if (restOfLine && restOfLine.length > 2) currentRow.action = restOfLine.replace(/^[：:]\s*/, '');
                continue;
            }

            if (trimmed.includes('景别')) {
                const m = trimmed.match(/景别[：:]\s*(.+)/);
                if (m) currentRow.shot = m[1].trim();
                continue;
            }
            if (trimmed.includes('运镜')) {
                const m = trimmed.match(/运镜[：:]\s*(.+)/);
                if (m) currentRow.scene = m[1].trim();
                continue;
            }
            if (trimmed.includes('画面') || trimmed.includes('动作')) {
                const m = trimmed.match(/(?:画面|动作)[\/、]?(?:动作)?[：:]\s*(.+)/);
                if (m) currentRow.action = m[1].trim();
                else if (trimmed.includes('：') || trimmed.includes(':')) {
                    const parts = trimmed.split(/[：:]/);
                    if (parts.length >= 2) currentRow.action = parts.slice(1).join('：').trim();
                }
                continue;
            }
            if (trimmed.includes('台词') || trimmed.includes('对话')) {
                const m = trimmed.match(/(?:台词|对话)[：:]\s*[""]?(.+)[""]?$/);
                if (m) { currentRow.dialog = m[1].trim(); saveRow(); }
                else if ((trimmed.startsWith('"') || trimmed.startsWith('"')) && 
                       (trimmed.endsWith('"') || trimmed.endsWith('"'))) {
                    currentRow.dialog = trimmed.replace(/^[""]|[""]$/g, '');
                    saveRow();
                }
                continue;
            }

            if (/^[\d]+[、.．]/.test(trimmed)) {
                if (currentRow.action || currentRow.time) saveRow();
                currentRow.action = trimmed.replace(/^[\d]+[、.．．]\s*/, '');
                continue;
            }

            if (trimmed.startsWith('📷') || trimmed.startsWith('🎬') || trimmed.startsWith('镜头')) {
                if (currentRow.action || currentRow.time) saveRow();
                const tm = trimmed.match(/(\d+)\s*[-–~]\s*(\d+)\s*(秒|s)/i);
                if (tm) currentRow.time = `${tm[1]}-${tm[2]}${tm[3]}`;
                const desc = trimmed.replace(/^📷\s*/, '').replace(/^🎬\s*/, '').replace(/^镜头\s*\d*[：:]\s*/, '')
                    .replace(/\d+\s*[-–~]\s*\d+\s*(秒|s)/i, '').trim();
                if (desc && desc.length > 2) currentRow.action = desc;
                continue;
            }

            if (trimmed.length > 5 && !trimmed.startsWith('#') && !trimmed.startsWith('*')) {
                if (!currentRow.action) currentRow.action = trimmed;
                else if (!currentRow.dialog && trimmed.length < 50) {
                    currentRow.dialog = trimmed.replace(/^[""「]|[""」]$/g, '');
                    saveRow();
                }
            }
        }

        if (currentRow.action || currentRow.dialog) saveRow();

        if (scriptRows.length === 0) {
            let inContent = false;
            for (const line of lines) {
                const t = line.trim();
                if (t.startsWith('---')) { inContent = true; continue; }
                if (t.startsWith('要求') || t.startsWith('- ')) continue;
                if (inContent && t.length > 10 && scriptRows.length < 8) {
                    scriptRows.push({ time: `${scriptRows.length * 5}-${(scriptRows.length + 1) * 5}秒`, shot: '', scene: '', action: t, dialog: '' });
                }
            }
        }
    }

    return (
        <div className="douyin-preview p-5 rounded-xl text-white overflow-x-auto" style={{
            background: 'linear-gradient(180deg, #1a1a1a 0%, #2d2d2d 100%)',
        }}>
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                    🎬 {title || '抖音短视频脚本'}
                </h2>
                <span className="px-3 py-1 bg-white/10 rounded-full text-xs">
                    30-60秒 · 爆款短视频
                </span>
            </div>

            {imageUrl && (
                <div className="mb-4 flex gap-3 items-center">
                    <img 
                        src={imageUrl} 
                        alt="封面" 
                        className="w-20 h-20 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => window.open(imageUrl, '_blank')}
                    />
                    <div className="flex-1 text-xs text-gray-400">
                        <p className="mb-1 font-medium text-gray-300">📌 视频封面</p>
                        <p>点击图片查看大图，建议使用竖版封面</p>
                    </div>
                </div>
            )}

            {scriptRows.length > 0 ? (
                <table className="w-full text-sm border-collapse">
                    <thead>
                        <tr className="border-b border-gray-700">
                            <th className="py-2 px-3 text-left text-gray-400 font-medium w-20">时间</th>
                            <th className="py-2 px-3 text-left text-gray-400 font-medium w-24">景别</th>
                            <th className="py-2 px-3 text-left text-gray-400 font-medium w-24">运镜</th>
                            <th className="py-2 px-3 text-left text-gray-400 font-medium">画面/动作</th>
                            <th className="py-2 px-3 text-left text-gray-400 font-medium">台词</th>
                        </tr>
                    </thead>
                    <tbody>
                        {scriptRows.map((row, index) => (
                            <tr key={index} className={`border-b border-gray-800 hover:bg-white/5 transition-colors ${index % 2 === 0 ? '' : 'bg-white/[0.02]'}`}>
                                <td className="py-3 px-3">
                                    <span className="inline-block px-2 py-0.5 bg-purple-500/30 rounded text-purple-300 text-xs">
                                        {row.time || `${index * 5}-${(index + 1) * 5}秒`}
                                    </span>
                                </td>
                                <td className="py-3 px-3 text-gray-300">{row.shot || '-'}</td>
                                <td className="py-3 px-3 text-gray-400">{row.scene || '-'}</td>
                                <td className="py-3 px-3 text-gray-300 max-w-[200px]" title={row.action}>
                                    <span className="block truncate">{row.action || '-'}</span>
                                </td>
                                <td className="py-3 px-3 text-white font-medium">{row.dialog || ''}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            ) : (
                <div className="text-center py-8 space-y-4">
                    <p className="text-gray-500 text-sm">正在解析脚本内容...</p>
                    <div className="bg-white/5 rounded-lg p-4 max-h-60 overflow-y-auto">
                        <pre className="text-xs text-gray-400 whitespace-pre-wrap text-left leading-relaxed">
                            {content.slice(0, 500)}
                            {content.length > 500 ? '\n\n... (内容过长，已截断)' : ''}
                        </pre>
                    </div>
                </div>
            )}

            {(bgm || sfx) && (
                <div className="mt-4 pt-3 border-t border-gray-700 space-y-2">
                    {bgm && (
                        <p className="text-sm text-gray-400 flex items-center gap-2">
                            <span>🎵</span> BGM：{bgm.replace('🎵', '').replace('BGM建议：', '').replace('BGM:', '').trim()}
                        </p>
                    )}
                    {sfx && (
                        <p className="text-sm text-gray-400 flex items-center gap-2">
                            <span>🔊</span> 音效：{sfx.replace('🔊', '').replace('音效建议：', '').replace('音效:', '').trim()}
                        </p>
                    )}
                </div>
            )}

            <div className="mt-4 text-center text-xs text-gray-500">
                抖音短视频脚本 · 可直接复制使用
            </div>
        </div>
    );
}
