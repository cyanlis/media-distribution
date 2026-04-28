import { Router, Request, Response } from 'express';
import { getVideoInfo, getSubtitle, downloadAudio, downloadMediaFiles } from '../services/crawlerService.js';
import { transcribeAudio } from '../services/asrService.js';
import { getDb, saveDatabase } from '../db/index.js';
import { ApiResponse, ProcessVideoResponse, VideoInfo } from '../types/index.js';

const router = Router();

router.post('/info', async (req: Request, res: Response) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({
                code: 400,
                message: '请提供视频链接',
            } as ApiResponse<null>);
        }

        const videoInfo = await getVideoInfo(url);

        const db = getDb();
        const result = db.exec('SELECT * FROM videos WHERE bvid = ?', [videoInfo.bvid]);
        
        if (result.length > 0 && result[0].values.length > 0) {
            (videoInfo as any).cached = true;
        }

        res.json({
            code: 0,
            data: videoInfo,
        } as ApiResponse<VideoInfo>);
    } catch (error: any) {
        console.error('获取视频信息失败:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '获取视频信息失败',
        } as ApiResponse<null>);
    }
});

router.post('/process', async (req: Request, res: Response) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({
                code: 400,
                message: '请提供视频链接',
            } as ApiResponse<null>);
        }

        const videoInfo = await getVideoInfo(url);

        console.log('正在下载视频和音频文件...');
        const mediaFiles = await downloadMediaFiles(videoInfo.bvid, videoInfo.cid);
        
        if (mediaFiles.videoUrl) {
            videoInfo.videoUrl = mediaFiles.videoUrl;
        }
        if (mediaFiles.audioUrl) {
            videoInfo.audioUrl = mediaFiles.audioUrl;
        }
        
        console.log('正在获取字幕...');
        let transcriptionText = await getSubtitle(videoInfo.bvid, videoInfo.cid);

        if (!transcriptionText) {
            console.log('没有字幕，使用ASR转写...');
            
            try {
                const audioDir = `${process.cwd()}/uploads/audios`;
                const audioPath = `${audioDir}/${videoInfo.bvid}.m4a`;
                
                let pathForAsr = audioPath;
                if (!require('fs').existsSync(audioPath)) {
                    pathForAsr = await downloadAudio(videoInfo.bvid, videoInfo.cid);
                }
                
                console.log('开始ASR转写...');
                const transcription = await transcribeAudio(pathForAsr);
                transcriptionText = transcription.text;
                console.log('ASR转写完成');
            } catch (asrError: any) {
                console.error('ASR转写失败:', asrError);
                return res.status(400).json({
                    code: 400,
                    message: `音频处理失败: ${asrError.message}`,
                } as ApiResponse<null>);
            }
        }

        const db = getDb();
        const now = new Date().toISOString();
        
        db.run(`
            INSERT OR REPLACE INTO videos (bvid, title, author, description, duration, cover_url, subtitle_text, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            videoInfo.bvid,
            videoInfo.title,
            videoInfo.author,
            videoInfo.description,
            videoInfo.duration,
            videoInfo.cover,
            transcriptionText,
            now
        ]);
        
        saveDatabase();

        res.json({
            code: 0,
            data: {
                videoInfo,
                transcription: {
                    text: transcriptionText,
                    duration: videoInfo.duration,
                    confidence: 1,
                },
            },
        } as ApiResponse<ProcessVideoResponse>);
    } catch (error: any) {
        console.error('处理视频失败:', error);
        res.status(500).json({
            code: 500,
            message: error.message || '处理视频失败',
        } as ApiResponse<null>);
    }
});

router.get('/subtitle/:bvid', async (req: Request, res: Response) => {
    try {
        const { bvid } = req.params;

        const db = getDb();
        const result = db.exec('SELECT subtitle_text FROM videos WHERE bvid = ?', [bvid]);
        
        if (result.length > 0 && result[0].values.length > 0) {
            const subtitle = result[0].values[0][0] as string;
            return res.json({
                code: 0,
                data: { text: subtitle },
            });
        }

        const subtitle = await getSubtitle(bvid);
        
        if (subtitle) {
            db.run('UPDATE videos SET subtitle_text = ? WHERE bvid = ?', [subtitle, bvid]);
            saveDatabase();
        }

        res.json({
            code: 0,
            data: { text: subtitle },
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

export default router;
