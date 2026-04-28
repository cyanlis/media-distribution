import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPaths = [
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../.env'),
];

for (const envPath of envPaths) {
    const result = dotenv.config({ path: envPath });
    if (!result.error) {
        console.log('Loaded .env from:', envPath);
        break;
    }
}

export const config = {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    
    asr: {
        apiKey: process.env.ASR_API_KEY || '',
        baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/audio/asr',
    },
    
    ai: {
        apiKey: process.env.AI_API_KEY || '',
        baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation',
        model: 'qwen-plus',
    },
    
    image: {
        apiKey: process.env.IMAGE_API_KEY || process.env.AI_API_KEY || '',
        baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
        model: 'wanx-v1',
    },
    
    database: {
        path: process.env.DATABASE_PATH || './data/app.db',
    },
    
    upload: {
        dir: process.env.UPLOAD_DIR || './uploads',
        maxSize: parseInt(process.env.MAX_FILE_SIZE || '104857600', 10),
    },
};

export const STYLE_PROMPTS: Record<string, string> = {
    xiaohongshu: `你是小红书爆款内容创作专家。请将以下内容改写为小红书风格，严格按格式输出：

【标题】用emoji和数字，吸睛有悬念

✨ 核心要点（用列表形式）：
• 要点1：具体内容
• 要点2：具体内容
• 要点3：具体内容

📝 详细内容：
分段清晰，每段2-3句话，适当使用emoji 💡

💬 互动话题：
#话题标签1 #话题标签2

📌 小贴士：
配图建议：建议配什么类型的图片

要求：
- 多用emoji增加活泼感
- 分段要清晰，方便阅读
- 语言要亲切，像朋友聊天
- 结尾要有互动引导`,

    wechat: `你是公众号深度内容创作专家。请将以下内容改写为公众号风格，严格按格式输出：

**核心观点**

用一句话概括文章核心价值

一、第一部分标题

详细内容段落，逻辑清晰，数据支撑。

> 金句引用或重要观点

二、第二部分标题

继续深入分析，提供案例。

**总结**

提炼核心要点，引导关注。

---
📌 本文由AI创作助手生成

要求：
- 使用层级标题（一、二、三...）
- 段落之间留白，方便阅读
- 适当引用增加可信度
- 结尾有总结和引导`,

    weibo: `你是微博热点内容创作专家。请将以下内容改写为微博风格：

用最简洁有力的语言表达核心观点，控制在280字以内。

#话题标签1 #话题标签2 #话题标签3

💡 核心要点：
• 要点1
• 要点2

👉 引导互动：转发+评论

要求：
- 控制在280字以内
- 添加2-3个话题标签
- 语言简洁有力
- 适当使用emoji
- 结尾引导互动`,

    douyin: `你是抖音短视频脚本创作专家。请将以下内容改写为抖音短视频脚本，严格按格式输出：

【标题】3秒黄金钩子

📷 镜头1：开场画面
景别：特写/中景/全景
运镜：推/拉/摇/移
台词：开场白（口语化，接地气）

🎬 镜头2：核心内容
景别：中景
运镜：固定
台词：主要内容表达

🎬 镜头3：高潮/转折
景别：特写
运镜：快速切换
台词：情绪爆发点

🎬 镜头4：结尾互动
景别：中景
运镜：固定
台词：引导点赞关注

🎵 BGM建议：推荐背景音乐风格
🔊 音效建议：转场音效、强调音效

要求：
- 开头3秒必须抓住眼球
- 台词要口语化，像聊天
- 镜头提示要具体
- 控制总时长30-60秒`,
};

console.log('Config loaded - ASR API Key exists:', !!config.asr.apiKey, 'Key length:', config.asr.apiKey?.length || 0);
