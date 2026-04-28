import { create } from 'zustand';

export type PlatformStyle = 'xiaohongshu' | 'wechat' | 'weibo' | 'douyin';

export interface VideoInfo {
    bvid: string;
    title: string;
    description: string;
    author: string;
    duration: number;
    cover: string;
    videoUrl?: string;
    audioUrl?: string;
    viewCount?: number;
    likeCount?: number;
    danmakuCount?: number;
    cached?: boolean;
}

export interface TranscriptionResult {
    text: string;
    duration: number;
    confidence: number;
}

export interface RewriteResult {
    style: PlatformStyle;
    content: string;
    metadata: {
        wordCount: number;
        estimatedReadTime: number;
        tags?: string[];
    };
}

export interface HistoryItem {
    id: string;
    createdAt: string;
    sourceUrl: string;
    originalText: string;
    rewrites: Record<PlatformStyle, string>;
    favorite: boolean;
}

interface AppState {
    videoInfo: VideoInfo | null;
    transcription: TranscriptionResult | null;
    rewrites: Record<PlatformStyle, RewriteResult | null>;
    activeTab: PlatformStyle;
    isLoading: boolean;
    loadingMessage: string;
    history: HistoryItem[];
    
    setVideoInfo: (info: VideoInfo | null) => void;
    setTranscription: (transcription: TranscriptionResult | null) => void;
    setRewrites: (rewrites: Record<PlatformStyle, RewriteResult | null>) => void;
    setActiveTab: (tab: PlatformStyle) => void;
    setLoading: (loading: boolean, message?: string) => void;
    setHistory: (history: HistoryItem[]) => void;
    reset: () => void;
}

const initialState = {
    videoInfo: null,
    transcription: null,
    rewrites: {
        xiaohongshu: null,
        wechat: null,
        weibo: null,
        douyin: null,
    },
    activeTab: 'xiaohongshu' as PlatformStyle,
    isLoading: false,
    loadingMessage: '',
    history: [],
};

export const useAppStore = create<AppState>((set) => ({
    ...initialState,
    
    setVideoInfo: (info) => set({ videoInfo: info }),
    setTranscription: (transcription) => set({ transcription }),
    setRewrites: (rewrites) => set({ rewrites }),
    setActiveTab: (tab) => set({ activeTab: tab }),
    setLoading: (loading, message = '') => set({ isLoading: loading, loadingMessage: message }),
    setHistory: (history) => set({ history }),
    reset: () => set(initialState),
}));
