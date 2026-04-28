import { Router, Request, Response } from 'express';
import { extractVideoFrames, getVideoThumbnail } from '../services/frameService.js';

const router = Router();

router.post('/extract', async (req: Request, res: Response) => {
    try {
        const { videoUrl, bvid, contentContext } = req.body;

        if (!videoUrl || !bvid) {
            return res.status(400).json({
                code: 400,
                message: '请提供视频URL和BVID',
            });
        }

        const result = await extractVideoFrames(videoUrl, bvid, contentContext);

        res.json({
            code: 200,
            data: result,
        });
    } catch (error: any) {
        console.error('提取关键帧错误:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '提取关键帧失败',
        });
    }
});

router.get('/thumbnail/:bvid', async (req: Request, res: Response) => {
    try {
        const { bvid } = req.params;
        
        const thumbnailUrl = await getVideoThumbnail(bvid);

        res.json({
            code: 200,
            data: { url: thumbnailUrl },
        });
    } catch (error: any) {
        console.error('获取缩略图错误:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '获取缩略图失败',
        });
    }
});

export default router;
