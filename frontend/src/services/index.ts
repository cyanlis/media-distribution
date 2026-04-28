import api from './api';
import { VideoInfo, TranscriptionResult, PlatformStyle, RewriteResult } from '../store/useAppStore';

export interface ImageResult {
    url: string;
    localPath?: string;
    prompt: string;
}

export interface FrameResult {
    url: string;
    localPath: string;
    timestamp: number;
}

export const videoService = {
    async getVideoInfo(url: string): Promise<VideoInfo> {
        const response = await api.post('/video/info', { url });
        return response.data.data;
    },

    async processVideo(url: string): Promise<{
        videoInfo: VideoInfo;
        transcription: TranscriptionResult;
    }> {
        const response = await api.post('/video/process', { url });
        return response.data.data;
    },

    async getSubtitle(bvid: string): Promise<{ text: string | null }> {
        const response = await api.get(`/video/subtitle/${bvid}`);
        return response.data.data;
    },
};

export const rewriteService = {
    async rewriteSingle(text: string, style: PlatformStyle): Promise<RewriteResult> {
        const response = await api.post('/rewrite/single', { text, style });
        return response.data.data;
    },

    async rewriteBatch(
        text: string,
        styles: PlatformStyle[],
        sourceUrl?: string,
        sourceTitle?: string
    ): Promise<Record<PlatformStyle, RewriteResult>> {
        const response = await api.post('/rewrite/batch', {
            text,
            styles,
            sourceUrl,
            sourceTitle,
        });
        return response.data.data;
    },
};

export const imageService = {
    async generateImage(title: string, platform: PlatformStyle): Promise<ImageResult> {
        const response = await api.post('/image/generate', { title, platform });
        return response.data.data;
    },

    async generateAndSaveImage(title: string, platform: PlatformStyle): Promise<ImageResult> {
        const response = await api.post('/image/generate-and-save', { title, platform });
        return response.data.data;
    },
};

export const frameService = {
    async extractFrames(videoUrl: string, bvid: string, contentContext?: string): Promise<{
        allFrames: FrameResult[];
        bestFrame: FrameResult | null;
    }> {
        const response = await api.post('/frame/extract', { videoUrl, bvid, contentContext });
        return response.data.data;
    },

    async getThumbnail(bvid: string): Promise<{ url: string }> {
        const response = await api.get(`/frame/thumbnail/${bvid}`);
        return response.data.data;
    },
};

export const historyService = {
    async getList(page: number = 1, limit: number = 20) {
        const response = await api.get('/history', { params: { page, limit } });
        return response.data.data;
    },

    async getById(id: string) {
        const response = await api.get(`/history/${id}`);
        return response.data.data;
    },

    async delete(id: string) {
        const response = await api.delete(`/history/${id}`);
        return response.data;
    },

    async toggleFavorite(id: string, favorite: boolean) {
        const response = await api.patch(`/history/${id}/favorite`, { favorite });
        return response.data;
    },

    async search(keyword: string) {
        const response = await api.get('/history/search', { params: { keyword } });
        return response.data.data;
    },
};
