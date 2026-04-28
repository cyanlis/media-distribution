import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { config } from '../config/index.js';
import { PlatformStyle } from '../types/index.js';

export interface ImageResult {
    url: string;
    localPath?: string;
    prompt: string;
}

const PLATFORM_IMAGE_PROMPTS: Record<PlatformStyle, string> = {
    xiaohongshu: `A cute and trendy illustration in soft pastel colors, minimalist style with pink and coral tones, lifestyle aesthetic, warm and inviting atmosphere, simple geometric shapes, modern social media style, clean composition`,
    
    wechat: `A professional and clean illustration in green and white tones, minimalist business style, elegant and trustworthy, modern tech aesthetic, simple shapes and lines, corporate yet friendly atmosphere`,
    
    weibo: `A bold and eye-catching illustration with red accents, dynamic composition, social media trending style, energetic and vibrant, modern pop art influence, attention-grabbing design`,
    
    douyin: `A trendy and dynamic illustration with dark background and neon accents, TikTok style, young and energetic vibe, music and video themed, bold colors, modern digital art style`,
};

export async function generateCoverImage(
    title: string,
    platform: PlatformStyle = 'xiaohongshu'
): Promise<ImageResult> {
    const stylePrompt = PLATFORM_IMAGE_PROMPTS[platform];
    
    const prompt = `${stylePrompt}, representing the topic: "${title.substring(0, 50)}", suitable for social media cover image, high quality, 4k`;

    try {
        const response = await axios.post(
            'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
            {
                model: config.image.model,
                input: {
                    prompt: prompt,
                },
                parameters: {
                    style: '<auto>',
                    size: '1024*1024',
                    n: 1,
                },
            },
            {
                headers: {
                    'Authorization': `Bearer ${config.image.apiKey}`,
                    'Content-Type': 'application/json',
                    'X-DashScope-Async': 'enable',
                },
                timeout: 60000,
            }
        );

        const taskId = response.data.output?.task_id;
        
        if (!taskId) {
            throw new Error('未能获取图像生成任务ID');
        }

        const imageUrl = await pollImageTask(taskId);
        
        return {
            url: imageUrl,
            prompt: prompt,
        };
    } catch (error: any) {
        console.error('图像生成错误:', error.response?.data || error.message);
        
        return generateFallbackImage(title, platform);
    }
}

async function pollImageTask(taskId: string): Promise<string> {
    const maxAttempts = 30;
    const interval = 2000;

    for (let i = 0; i < maxAttempts; i++) {
        try {
            const response = await axios.get(
                `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${config.image.apiKey}`,
                    },
                }
            );

            const status = response.data.output?.task_status;
            
            if (status === 'SUCCEEDED') {
                const results = response.data.output?.results;
                if (results && results.length > 0) {
                    return results[0].url;
                }
            }
            
            if (status === 'FAILED') {
                throw new Error('图像生成失败: ' + response.data.output?.message);
            }

            await new Promise(resolve => setTimeout(resolve, interval));
        } catch (error: any) {
            if (error.message?.includes('生成失败')) {
                throw error;
            }
            await new Promise(resolve => setTimeout(resolve, interval));
        }
    }

    throw new Error('图像生成超时');
}

async function generateFallbackImage(title: string, platform: PlatformStyle): Promise<ImageResult> {
    const colors: Record<PlatformStyle, string[]> = {
        xiaohongshu: ['FF2442', 'FFB6C1', 'FFC0CB'],
        wechat: ['07C160', 'E8F5E9', '4CAF50'],
        weibo: ['E6162D', 'FF5252', 'FFCDD2'],
        douyin: ['00F2EA', 'FF0050', '000000'],
    };

    const platformColors = colors[platform];
    const encodedTitle = encodeURIComponent(title.substring(0, 20));
    
    const placeholderUrl = `https://placehold.co/1024x1024/${platformColors[0]}/${platformColors[2]}?text=${encodedTitle}&font=roboto`;

    return {
        url: placeholderUrl,
        prompt: `Placeholder image for: ${title}`,
    };
}

export async function downloadImage(url: string, filename: string): Promise<string> {
    const uploadDir = config.upload.dir;
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, filename);
    
    const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
    });

    fs.writeFileSync(filePath, response.data);
    
    return filePath;
}

export async function generateAndSaveImage(
    title: string,
    platform: PlatformStyle
): Promise<ImageResult> {
    const result = await generateCoverImage(title, platform);
    
    if (result.url && !result.url.includes('placehold.co')) {
        try {
            const filename = `cover_${platform}_${Date.now()}.png`;
            result.localPath = await downloadImage(result.url, filename);
        } catch (error) {
            console.error('保存图片失败:', error);
        }
    }
    
    return result;
}

export default {
    generateCoverImage,
    generateAndSaveImage,
    downloadImage,
};
