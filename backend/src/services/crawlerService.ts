import puppeteer from 'puppeteer';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { config } from '../config/index.js';
import { VideoInfo } from '../types/index.js';

function extractBvid(url: string): string | null {
    const match = url.match(/BV[a-zA-Z0-9]+/);
    return match ? match[0] : null;
}

function extractAid(url: string): string | null {
    const match = url.match(/av(\d+)/i);
    return match ? match[1] : null;
}

function normalizeUrl(url: string): string {
    url = url.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }
    return url;
}

function isValidBilibiliUrl(url: string): boolean {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname.includes('bilibili.com');
    } catch {
        return false;
    }
}

function ensureDir(dirPath: string) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

interface VideoApiData {
    bvid: string;
    aid: number;
    title: string;
    pic: string;
    desc: string;
    duration: number;
    owner: {
        mid: number;
        name: string;
    };
    cid: number;
    stat?: {
        view: number;
        like: number;
        danmaku: number;
    };
}

async function getVideoApiData(bvid: string): Promise<VideoApiData> {
    const response = await axios.get(`https://api.bilibili.com/x/web-interface/view`, {
        params: { bvid },
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
            'Referer': `https://www.bilibili.com/video/${bvid}`,
        },
    });

    if (response.data.code !== 0) {
        throw new Error(response.data.message || '获取视频信息失败');
    }

    return response.data.data;
}

async function getAudioUrl(bvid: string, cid: number): Promise<string | null> {
    const response = await axios.get(`https://api.bilibili.com/x/player/playurl`, {
        params: {
            bvid,
            cid,
            qn: 16,
            fnver: 0,
            fnval: 4048,
            fourk: 1,
        },
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
            'Referer': `https://www.bilibili.com/video/${bvid}`,
        },
    });

    if (response.data.code !== 0) {
        throw new Error(response.data.message || '获取播放地址失败');
    }

    const dash = response.data.data?.dash;
    if (dash?.audio && dash.audio.length > 0) {
        return dash.audio[0].baseUrl || dash.audio[0].base_url;
    }

    return null;
}

async function getVideoStreamUrl(bvid: string, cid: number): Promise<string | null> {
    const response = await axios.get(`https://api.bilibili.com/x/player/playurl`, {
        params: {
            bvid,
            cid,
            qn: 64,
            fnver: 0,
            fnval: 4048,
            fourk: 0,
        },
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
            'Referer': `https://www.bilibili.com/video/${bvid}`,
        },
    });

    if (response.data.code !== 0) {
        return null;
    }

    const dash = response.data.data?.dash;
    if (dash?.video && dash.video.length > 0) {
        return dash.video[0].baseUrl || dash.video[0].base_url;
    }

    return null;
}

async function downloadFile(url: string, outputPath: string, referer: string): Promise<string> {
    if (fs.existsSync(outputPath)) {
        return outputPath;
    }

    const response = await axios({
        method: 'GET',
        url,
        responseType: 'stream',
        headers: {
            'Referer': referer,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
        },
        timeout: 120000,
    });

    const writer = fs.createWriteStream(outputPath);
    
    return new Promise((resolve, reject) => {
        response.data.pipe(writer);
        writer.on('finish', () => resolve(outputPath));
        writer.on('error', reject);
    });
}

async function downloadCover(bvid: string, coverUrl: string): Promise<string> {
    const coverDir = path.join(config.upload.dir, 'covers');
    ensureDir(coverDir);
    
    const ext = coverUrl.includes('.jpg') ? '.jpg' : coverUrl.includes('.png') ? '.png' : '.jpg';
    const coverPath = path.join(coverDir, `${bvid}${ext}`);
    
    if (fs.existsSync(coverPath)) {
        return `/uploads/covers/${bvid}${ext}`;
    }

    try {
        await downloadFile(coverUrl, coverPath, `https://www.bilibili.com/video/${bvid}`);
        return `/uploads/covers/${bvid}${ext}`;
    } catch (error) {
        console.error('下载封面失败:', error);
        return coverUrl;
    }
}

async function downloadVideoFile(bvid: string, cid: number): Promise<string | null> {
    const videoDir = path.join(config.upload.dir, 'videos');
    ensureDir(videoDir);
    
    const videoPath = path.join(videoDir, `${bvid}.mp4`);
    
    if (fs.existsSync(videoPath)) {
        return `/uploads/videos/${bvid}.mp4`;
    }

    try {
        const videoUrl = await getVideoStreamUrl(bvid, cid);
        if (!videoUrl) return null;

        console.log('正在下载视频文件...');
        await downloadFile(videoUrl, videoPath, `https://www.bilibili.com/video/${bvid}`);
        console.log(`视频已保存: ${videoPath}`);
        return `/uploads/videos/${bvid}.mp4`;
    } catch (error) {
        console.error('下载视频失败:', error);
        return null;
    }
}

async function downloadAudioFile(bvid: string, cid: number): Promise<string | null> {
    const audioDir = path.join(config.upload.dir, 'audios');
    ensureDir(audioDir);
    
    const audioPath = path.join(audioDir, `${bvid}.m4a`);
    
    if (fs.existsSync(audioPath)) {
        return `/uploads/audios/${bvid}.m4a`;
    }

    try {
        const audioUrl = await getAudioUrl(bvid, cid);
        if (!audioUrl) return null;

        console.log('正在下载音频文件...');
        await downloadFile(audioUrl, audioPath, `https://www.bilibili.com/video/${bvid}`);
        console.log(`音频已保存: ${audioPath}`);
        return `/uploads/audios/${bvid}.m4a`;
    } catch (error) {
        console.error('下载音频失败:', error);
        return null;
    }
}

export async function getVideoInfo(url: string): Promise<VideoInfo> {
    url = normalizeUrl(url);
    
    if (!isValidBilibiliUrl(url)) {
        throw new Error('请输入有效的B站视频链接');
    }

    const bvid = extractBvid(url);
    const aid = extractAid(url);

    if (!bvid && !aid) {
        throw new Error('无法从链接中提取视频ID，请确认是正确的B站视频链接');
    }

    try {
        const data = await getVideoApiData(bvid!);

        const localCoverUrl = await downloadCover(data.bvid, data.pic);

        return {
            bvid: data.bvid,
            title: data.title,
            description: data.desc,
            author: data.owner.name,
            duration: data.duration,
            cover: localCoverUrl,
            cid: data.cid,
            viewCount: data.stat?.view || 0,
            likeCount: data.stat?.like || 0,
            danmakuCount: data.stat?.danmaku || 0,
        };
    } catch (error: any) {
        console.error('API获取失败，尝试Puppeteer:', error.message);
        return await getVideoInfoByPuppeteer(url);
    }
}

export async function downloadMediaFiles(bvid: string, cid?: number): Promise<{
    videoUrl: string | null;
    audioUrl: string | null;
}> {
    let videoCid = cid;
    if (!videoCid) {
        const data = await getVideoApiData(bvid);
        videoCid = data.cid;
    }

    const [videoUrl, audioUrl] = await Promise.all([
        downloadVideoFile(bvid, videoCid),
        downloadAudioFile(bvid, videoCid),
    ]);

    return { videoUrl, audioUrl };
}

async function getVideoInfoByPuppeteer(url: string): Promise<VideoInfo> {
    let browser = null;
    try {
        browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ],
        });

        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36');
        
        await page.goto(url, { 
            waitUntil: 'domcontentloaded', 
            timeout: 30000 
        });

        const videoInfo = await page.evaluate(() => {
            const initialState = (window as any).__INITIAL_STATE__;
            const videoData = initialState?.videoData;
            
            return {
                bvid: initialState?.bvid || videoData?.bvid || '',
                title: videoData?.title || document.querySelector('h1.video-title, h1[class*="title"]')?.textContent?.trim() || '未知标题',
                description: videoData?.desc || '',
                author: videoData?.owner?.name || videoData?.owner?.mid || '',
                duration: videoData?.duration || 0,
                cover: videoData?.pic || '',
                cid: videoData?.cid || 0,
            };
        });

        if (!videoInfo.bvid) {
            throw new Error('无法获取视频信息，请确认视频链接有效');
        }

        return {
            bvid: videoInfo.bvid,
            title: videoInfo.title,
            description: videoInfo.description,
            author: videoInfo.author,
            duration: videoInfo.duration,
            cover: videoInfo.cover,
            cid: videoInfo.cid,
        };
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

export async function getSubtitle(bvid: string, cid?: number): Promise<string | null> {
    let browser = null;
    try {
        browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu'
            ],
        });

        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36');
        
        const videoUrl = `https://www.bilibili.com/video/${bvid}`;
        await page.goto(videoUrl, { 
            waitUntil: 'domcontentloaded', 
            timeout: 30000 
        });

        const subtitleInfo = await page.evaluate(async () => {
            const initialState = (window as any).__INITIAL_STATE__;
            const subtitles = initialState?.videoData?.subtitle?.list;
            if (subtitles && subtitles.length > 0) {
                return {
                    url: subtitles[0].subtitle_url,
                    lan: subtitles[0].lan,
                };
            }
            return null;
        });

        if (subtitleInfo?.url) {
            let subtitleUrl = subtitleInfo.url;
            if (subtitleUrl.startsWith('//')) {
                subtitleUrl = `https:${subtitleUrl}`;
            }
            
            const response = await axios.get(subtitleUrl, {
                headers: {
                    'Referer': videoUrl,
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                }
            });
            
            if (response.data?.body) {
                const subtitleText = response.data.body
                    .map((item: any) => item.content)
                    .join('\n');
                return subtitleText;
            }
        }

        return null;
    } catch (error) {
        console.error('获取字幕失败:', error);
        return null;
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

export async function downloadAudio(bvid: string, cid?: number): Promise<string> {
    const audioDir = path.join(config.upload.dir, 'audios');
    ensureDir(audioDir);

    const audioPath = path.join(audioDir, `${bvid}.m4a`);
    
    if (fs.existsSync(audioPath)) {
        return audioPath;
    }

    let videoCid = cid;
    if (!videoCid) {
        const data = await getVideoApiData(bvid);
        videoCid = data.cid;
    }

    console.log('正在获取音频URL...');
    const audioUrl = await getAudioUrl(bvid, videoCid);

    if (!audioUrl) {
        throw new Error('无法获取音频URL，视频可能需要登录或已下架');
    }

    console.log('正在下载音频...');
    await downloadFile(audioUrl, audioPath, `https://www.bilibili.com/video/${bvid}`);
    console.log(`音频已保存: ${audioPath}`);
    return audioPath;
}

export default {
    getVideoInfo,
    getSubtitle,
    downloadAudio,
    downloadMediaFiles,
};
