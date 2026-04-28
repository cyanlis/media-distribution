import axios from 'axios';
import fs from 'fs';
import { config } from '../config/index.js';
import { TranscriptionResult } from '../types/index.js';

export async function transcribeAudio(audioPath: string): Promise<TranscriptionResult> {
    const audioBuffer = fs.readFileSync(audioPath);
    const base64Audio = audioBuffer.toString('base64');

    const ext = audioPath.split('.').pop()?.toLowerCase() || 'm4a';
    const mimeType = getMimeType(ext);

    try {
        const response = await axios.post(
            'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
            {
                model: 'qwen3-asr-flash',
                messages: [
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'input_audio',
                                input_audio: {
                                    data: `data:${mimeType};base64,${base64Audio}`,
                                },
                            },
                        ],
                    },
                ],
                stream: false,
            },
            {
                headers: {
                    'Authorization': `Bearer ${config.asr.apiKey}`,
                    'Content-Type': 'application/json',
                },
                timeout: 300000,
            }
        );

        const result = response.data;
        
        if (result.choices && result.choices[0]?.message?.content) {
            const text = result.choices[0].message.content;
            
            return {
                text,
                duration: 0,
                confidence: 0.9,
            };
        }

        throw new Error('ASR转写失败: ' + JSON.stringify(result));
    } catch (error: any) {
        console.error('ASR错误详情:', error.response?.data || error.message);
        if (error.response) {
            throw new Error(`ASR API错误: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
        }
        throw error;
    }
}

export async function transcribeAudioByUrl(audioUrl: string): Promise<TranscriptionResult> {
    try {
        const response = await axios.post(
            'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
            {
                model: 'qwen3-asr-flash',
                messages: [
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'input_audio',
                                input_audio: {
                                    data: audioUrl,
                                },
                            },
                        ],
                    },
                ],
                stream: false,
            },
            {
                headers: {
                    'Authorization': `Bearer ${config.asr.apiKey}`,
                    'Content-Type': 'application/json',
                },
                timeout: 300000,
            }
        );

        const result = response.data;
        
        if (result.choices && result.choices[0]?.message?.content) {
            const text = result.choices[0].message.content;
            
            return {
                text,
                duration: 0,
                confidence: 0.9,
            };
        }

        throw new Error('ASR转写失败: ' + JSON.stringify(result));
    } catch (error: any) {
        if (error.response) {
            throw new Error(`ASR API错误: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
        }
        throw error;
    }
}

function getMimeType(ext: string): string {
    const mimeTypes: Record<string, string> = {
        'm4a': 'audio/mp4',
        'mp3': 'audio/mpeg',
        'wav': 'audio/wav',
        'flac': 'audio/flac',
        'ogg': 'audio/ogg',
        'aac': 'audio/aac',
        'webm': 'audio/webm',
    };
    return mimeTypes[ext] || 'audio/mp4';
}

export default {
    transcribeAudio,
    transcribeAudioByUrl,
};
