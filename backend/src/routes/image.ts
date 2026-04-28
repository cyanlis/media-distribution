import { Router, Request, Response } from 'express';
import { generateCoverImage, generateAndSaveImage } from '../services/imageService.js';
import { PlatformStyle } from '../types/index.js';

const router = Router();

router.post('/generate', async (req: Request, res: Response) => {
    try {
        const { title, platform = 'xiaohongshu' } = req.body;

        if (!title) {
            return res.status(400).json({
                code: 400,
                message: '请提供标题',
            });
        }

        const result = await generateCoverImage(title, platform as PlatformStyle);

        res.json({
            code: 200,
            data: result,
        });
    } catch (error: any) {
        console.error('生成图片错误:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '生成图片失败',
        });
    }
});

router.post('/generate-and-save', async (req: Request, res: Response) => {
    try {
        const { title, platform = 'xiaohongshu' } = req.body;

        if (!title) {
            return res.status(400).json({
                code: 400,
                message: '请提供标题',
            });
        }

        const result = await generateAndSaveImage(title, platform as PlatformStyle);

        res.json({
            code: 200,
            data: result,
        });
    } catch (error: any) {
        console.error('生成并保存图片错误:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '生成图片失败',
        });
    }
});

export default router;
