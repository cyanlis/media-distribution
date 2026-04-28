import { Router, Request, Response } from 'express';
import { rewriteContent, rewriteBatch } from '../services/rewriteService.js';
import { getDb, saveDatabase } from '../db/index.js';
import { ApiResponse, PlatformStyle, RewriteResult, RewriteRequest, RewriteResponse } from '../types/index.js';

const router = Router();

router.post('/single', async (req: Request, res: Response) => {
    try {
        const { text, style } = req.body as { text: string; style: PlatformStyle };

        if (!text || !style) {
            return res.status(400).json({
                code: 400,
                message: '请提供文本和改写风格',
            } as ApiResponse<null>);
        }

        const result = await rewriteContent(text, style);

        res.json({
            code: 0,
            data: result,
        } as ApiResponse<RewriteResult>);
    } catch (error: any) {
        console.error('改写失败:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '改写失败',
        } as ApiResponse<null>);
    }
});

router.post('/batch', async (req: Request, res: Response) => {
    try {
        const { text, styles, sourceUrl, sourceTitle } = req.body as RewriteRequest & {
            sourceUrl?: string;
            sourceTitle?: string;
        };

        if (!text || !styles || styles.length === 0) {
            return res.status(400).json({
                code: 400,
                message: '请提供文本和改写风格列表',
            } as ApiResponse<null>);
        }

        const results = await rewriteBatch(text, styles);

        const db = getDb();
        const now = new Date().toISOString();
        
        db.run(`
            INSERT INTO rewrites (source_url, original_text, xiaohongshu_content, wechat_content, weibo_content, douyin_content, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            sourceUrl || '',
            text,
            results.xiaohongshu?.content || '',
            results.wechat?.content || '',
            results.weibo?.content || '',
            results.douyin?.content || '',
            now
        ]);
        
        saveDatabase();

        res.json({
            code: 0,
            data: results,
        } as ApiResponse<RewriteResponse>);
    } catch (error: any) {
        console.error('批量改写失败:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '批量改写失败',
        } as ApiResponse<null>);
    }
});

export default router;
