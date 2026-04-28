import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import axios from 'axios';
import { config } from '../config/index.js';

const execAsync = promisify(exec);

export interface FrameResult {
    url: string;
    localPath: string;
    timestamp: number;
}

async function downloadVideo(url: string, outputPath: string): Promise<string> {
    const response = await axios({
        method: 'GET',
        url,
        responseType: 'stream',
        timeout: 120000,
    });

    const writer = fs.createWriteStream(outputPath);
    
    return new Promise((resolve, reject) => {
        response.data.pipe(writer);
        writer.on('finish', () => resolve(outputPath));
        writer.on('error', reject);
    });
}

async function extractFrames(
    videoPath: string,
    outputDir: string,
    count: number = 5
): Promise<FrameResult[]> {
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const frames: FrameResult[] = [];
    const durationResult = await execAsync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`);
    const duration = parseFloat(durationResult.stdout.trim());

    const interval = duration / (count + 1);

    for (let i = 1; i <= count; i++) {
        const timestamp = Math.round(i * interval);
        const filename = `frame_${i.toString().padStart(2, '0')}.jpg`;
        const filepath = path.join(outputDir, filename);

        try {
            await execAsync(
                `ffmpeg -y -ss ${timestamp} -i "${videoPath}" -frames:v 1 -q:v 2 -vf "scale=1280:-1" "${filepath}"`,
                { timeout: 30000 }
            );

            frames.push({
                url: `/uploads/frames/${filename}`,
                localPath: filepath,
                timestamp,
            });
        } catch (error) {
            console.error(`Failed to extract frame at ${timestamp}s:`, error);
        }
    }

    return frames;
}

function selectBestFrame(frames: FrameResult[], context: string): FrameResult | null {
    if (frames.length === 0) return null;

    const keywords = ['重点', '总结', '结论', '核心', '关键', '重要', '最后'];
    
    let bestIndex = Math.floor(frames.length / 2);
    
    for (let i = 0; i < keywords.length; i++) {
        const index = frames.findIndex((_, idx) => 
            context.includes(keywords[i]) && idx >= Math.floor(frames.length * 0.3)
        );
        if (index !== -1) {
            bestIndex = index;
            break;
        }
    }

    return frames[bestIndex];
}

export async function extractVideoFrames(
    videoUrl: string,
    bvid: string,
    contentContext?: string
): Promise<{
    allFrames: FrameResult[];
    bestFrame: FrameResult | null;
}> {
    const tempDir = config.upload.dir;
    const framesDir = path.join(tempDir, 'frames', bvid);
    const videoPath = path.join(tempDir, `${bvid}.mp4`);

    try {
        console.log('Downloading video for frame extraction...');
        await downloadVideo(videoUrl, videoPath);
        
        console.log('Extracting frames...');
        const allFrames = await extractFrames(videoPath, framesDir, 5);
        
        const bestFrame = selectBestFrame(allFrames, contentContext || '');

        fs.unlinkSync(videoPath);

        return {
            allFrames,
            bestFrame,
        };
    } catch (error) {
        console.error('Error extracting video frames:', error);
        if (fs.existsSync(videoPath)) {
            fs.unlinkSync(videoPath);
        }
        throw error;
    }
}

export async function getVideoThumbnail(bvid: string): Promise<string> {
    try {
        const response = await axios.get(
            `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`
        );
        const picUrl = response.data.data?.pic;
        
        if (picUrl) {
            const thumbnailPath = path.join(config.upload.dir, 'thumbnails', `${bvid}.jpg`);
            const thumbnailDir = path.dirname(thumbnailPath);
            
            if (!fs.existsSync(thumbnailDir)) {
                fs.mkdirSync(thumbnailDir, { recursive: true });
            }

            const writer = fs.createWriteStream(thumbnailPath);
            const imageResponse = await axios({
                method: 'GET',
                url: picUrl,
                responseType: 'stream',
                timeout: 30000,
            });
            
            imageResponse.data.pipe(writer);
            
            return new Promise((resolve, reject) => {
                writer.on('finish', () => resolve(`/uploads/thumbnails/${bvid}.jpg`));
                writer.on('error', reject);
            });
        }
    } catch (error) {
        console.error('Error getting thumbnail:', error);
    }
    
    return '';
}
