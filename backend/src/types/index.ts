export interface VideoInfo {
    bvid: string;
    title: string;
    description: string;
    author: string;
    duration: number;
    cover: string;
    cid?: number;
    videoUrl?: string;
    audioUrl?: string;
    subtitleUrl?: string;
    viewCount?: number;
    likeCount?: number;
    danmakuCount?: number;
}

export interface TranscriptionResult {
    text: string;
    duration: number;
    confidence: number;
}

export type PlatformStyle = 'xiaohongshu' | 'wechat' | 'weibo' | 'douyin';

export interface RewriteResult {
    style: PlatformStyle;
    content: string;
    metadata: {
        wordCount: number;
        estimatedReadTime: number;
        tags?: string[];
    };
}

export interface HistoryRecord {
    id: string;
    createdAt: Date;
    sourceUrl: string;
    sourceTitle: string;
    originalText: string;
    rewrites: Record<PlatformStyle, string>;
    tags: string[];
    favorite: boolean;
}

export interface ApiResponse<T> {
    code: number;
    message?: string;
    data?: T;
}

export interface ProcessVideoRequest {
    url: string;
}

export interface ProcessVideoResponse {
    videoInfo: VideoInfo;
    transcription: TranscriptionResult;
}

export interface RewriteRequest {
    text: string;
    styles: PlatformStyle[];
}

export interface RewriteResponse {
    [key: string]: RewriteResult;
}
