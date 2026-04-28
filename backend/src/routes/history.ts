import { Router, Request, Response } from 'express';
import { getDb, saveDatabase } from '../db/index.js';
import { ApiResponse, HistoryRecord } from '../types/index.js';

const router = Router();

function parseHistoryRow(columns: string[], values: any[]): any {
    const obj: any = {};
    columns.forEach((col, i) => {
        obj[col] = values[i];
    });
    return obj;
}

router.get('/', (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const offset = (page - 1) * limit;

        const db = getDb();
        
        const countResult = db.exec('SELECT COUNT(*) as count FROM rewrites');
        const total = countResult.length > 0 ? (countResult[0].values[0][0] as number) : 0;
        
        const result = db.exec(`
            SELECT * FROM rewrites
            ORDER BY created_at DESC
            LIMIT ${limit} OFFSET ${offset}
        `);

        const records = result.length > 0 
            ? result[0].values.map(v => parseHistoryRow(result[0].columns, v))
            : [];

        res.json({
            code: 0,
            data: {
                list: records.map(r => ({
                    id: r.id,
                    createdAt: r.created_at,
                    sourceUrl: r.source_url,
                    originalText: r.original_text,
                    rewrites: {
                        xiaohongshu: r.xiaohongshu_content,
                        wechat: r.wechat_content,
                        weibo: r.weibo_content,
                        douyin: r.douyin_content,
                    },
                    favorite: Boolean(r.favorite),
                })),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

router.get('/:id', (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const db = getDb();
        const result = db.exec('SELECT * FROM rewrites WHERE id = ?', [id]);

        if (result.length === 0 || result[0].values.length === 0) {
            return res.status(404).json({
                code: 404,
                message: '记录不存在',
            });
        }

        const record = parseHistoryRow(result[0].columns, result[0].values[0]);

        res.json({
            code: 0,
            data: {
                id: record.id,
                createdAt: record.created_at,
                sourceUrl: record.source_url,
                originalText: record.original_text,
                rewrites: {
                    xiaohongshu: record.xiaohongshu_content,
                    wechat: record.wechat_content,
                    weibo: record.weibo_content,
                    douyin: record.douyin_content,
                },
                favorite: Boolean(record.favorite),
            },
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

router.delete('/:id', (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const db = getDb();
        db.run('DELETE FROM rewrites WHERE id = ?', [id]);
        saveDatabase();

        res.json({
            code: 0,
            message: '删除成功',
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

router.patch('/:id/favorite', (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { favorite } = req.body;

        const db = getDb();
        db.run('UPDATE rewrites SET favorite = ? WHERE id = ?', [favorite ? 1 : 0, id]);
        saveDatabase();

        res.json({
            code: 0,
            message: favorite ? '已收藏' : '已取消收藏',
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

router.get('/search', (req: Request, res: Response) => {
    try {
        const { keyword } = req.query;

        if (!keyword) {
            return res.status(400).json({
                code: 400,
                message: '请提供搜索关键词',
            });
        }

        const db = getDb();
        const searchPattern = `%${keyword}%`;
        
        const result = db.exec(`
            SELECT * FROM rewrites
            WHERE original_text LIKE ? OR xiaohongshu_content LIKE ? OR wechat_content LIKE ? OR weibo_content LIKE ? OR douyin_content LIKE ?
            ORDER BY created_at DESC
        `, [searchPattern, searchPattern, searchPattern, searchPattern, searchPattern]);

        const records = result.length > 0 
            ? result[0].values.map(v => parseHistoryRow(result[0].columns, v))
            : [];

        res.json({
            code: 0,
            data: records.map(r => ({
                id: r.id,
                createdAt: r.created_at,
                sourceUrl: r.source_url,
                originalText: r.original_text,
                rewrites: {
                    xiaohongshu: r.xiaohongshu_content,
                    wechat: r.wechat_content,
                    weibo: r.weibo_content,
                    douyin: r.douyin_content,
                },
                favorite: Boolean(r.favorite),
            })),
        });
    } catch (error: any) {
        res.status(500).json({
            code: 500,
            message: error.message,
        });
    }
});

export default router;
