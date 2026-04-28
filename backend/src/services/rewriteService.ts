import axios from 'axios';
import { config } from '../config/index.js';
import { PlatformStyle, RewriteResult } from '../types/index.js';
import { getPromptByPlatform } from '../prompts/index.js';

export async function rewriteContent(
    originalText: string,
    style: PlatformStyle
): Promise<RewriteResult> {
    const systemPrompt = getPromptByPlatform(style, originalText);

    const response = await axios.post(
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
        {
            model: config.ai.model,
            input: {
                messages: [
                    { role: 'system', content: '你是一位专业的内容创作专家，擅长根据不同平台特点创作内容。' },
                    { role: 'user', content: systemPrompt },
                ],
            },
            parameters: {
                temperature: 0.8,
                top_p: 0.9,
                max_tokens: 2000,
            },
        },
        {
            headers: {
                'Authorization': `Bearer ${config.ai.apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 120000,
        }
    );

    const content = response.data.output?.text || response.data.output?.choices?.[0]?.message?.content || '';
    
    const wordCount = content.length;
    const estimatedReadTime = Math.ceil(wordCount / 400);

    return {
        style,
        content,
        metadata: {
            wordCount,
            estimatedReadTime,
        },
    };
}

export async function rewriteBatch(
    originalText: string,
    styles: PlatformStyle[]
): Promise<Record<PlatformStyle, RewriteResult>> {
    const results: Record<PlatformStyle, RewriteResult> = {} as any;

    const promises = styles.map(async (style) => {
        const result = await rewriteContent(originalText, style);
        return { style, result };
    });

    const responses = await Promise.all(promises);

    for (const { style, result } of responses) {
        results[style] = result;
    }

    return results;
}

export default {
    rewriteContent,
    rewriteBatch,
};
