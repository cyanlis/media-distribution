# AI内容创作助手 - 开发文档

## 一、项目概述

### 1.1 项目简介
AI内容创作助手是一个智能化的内容分发平台，能够从B站视频提取内容，通过AI改写生成适合不同平台风格的内容，实现一键多平台分发。

### 1.2 核心功能
- B站视频数据爬取（音频/字幕）
- 音频转文字（阿里百炼 Fun-ASR）
- AI智能改写（4种平台风格）
- 前端多Tab展示与一键复制
- 历史记录管理

### 1.3 技术栈
| 层级 | 技术选型 |
|------|----------|
| 前端 | React 18 + TypeScript + Tailwind CSS |
| 后端 | Node.js + Express + TypeScript |
| 爬虫 | Puppeteer / Playwright |
| AI服务 | 阿里百炼 API |
| 数据库 | SQLite / MongoDB |
| 状态管理 | Zustand / React Query |

---

## 二、系统架构

### 2.1 整体架构图
```
┌─────────────────────────────────────────────────────────────┐
│                        前端 (React)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  │ 小红书Tab │ │ 公众号Tab │ │ 微博Tab  │ │ 抖音Tab  │       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘       │
│                      │ 一键复制 │ 历史记录                    │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/WebSocket
┌──────────────────────────┴──────────────────────────────────┐
│                     后端 API (Node.js)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │ 视频爬取服务 │  │ ASR转换服务  │  │ AI改写服务  │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │ 文件存储服务 │  │ 历史记录服务 │  │ 任务队列    │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────┐
│                      外部服务                                │
│  ┌─────────────────┐  ┌─────────────────────────────────┐  │
│  │ B站视频数据      │  │ 阿里百炼 API                     │  │
│  │ (视频/音频/字幕) │  │ (Fun-ASR + Qwen3.6-Plus)        │  │
│  └─────────────────┘  └─────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 数据流程
```
B站视频URL → 爬取视频信息 → 下载音频/字幕 
    → ASR语音转文字 → 原始文本 
    → AI改写(4种风格) → 展示结果 → 保存历史
```

---

## 三、功能模块详细设计

### 3.1 视频爬取模块

#### 3.1.1 功能描述
从B站获取视频元数据、音频文件和字幕文件。

#### 3.1.2 接口设计
```typescript
interface VideoCrawlerService {
    getVideoInfo(url: string): Promise<VideoInfo>;
    downloadAudio(bvid: string): Promise<string>;
    getSubtitle(bvid: string): Promise<string | null>;
}

interface VideoInfo {
    bvid: string;
    title: string;
    description: string;
    author: string;
    duration: number;
    cover: string;
    audioUrl: string;
    subtitleUrl?: string;
}
```

#### 3.1.3 实现方案
```javascript
// 爬虫核心逻辑
const puppeteer = require('puppeteer');

async function crawlBilibiliVideo(videoUrl) {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    
    await page.goto(videoUrl, { waitUntil: 'networkidle2' });
    
    const videoInfo = await page.evaluate(() => {
        return {
            title: document.querySelector('h1.video-title')?.textContent,
            author: document.querySelector('.up-name')?.textContent,
            bvid: window.__INITIAL_STATE__?.bvid
        };
    });
    
    await browser.close();
    return videoInfo;
}
```

#### 3.1.4 API端点
| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/video/info | 获取视频信息 |
| POST | /api/video/download | 下载音频文件 |
| GET | /api/video/subtitle/:bvid | 获取字幕文件 |

---

### 3.2 语音转文字模块（ASR）

#### 3.2.1 功能描述
使用阿里百炼 Fun-ASR 将音频转换为文字。

#### 3.2.2 API配置
```typescript
const ASR_CONFIG = {
    apiKey: 'sk-f6ac834b16fd4fb5b5ff3d5685640e08',
    baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/audio/asr',
    model: 'paraformer-realtime-v2'
};
```

#### 3.2.3 接口设计
```typescript
interface ASRService {
    transcribe(audioPath: string): Promise<TranscriptionResult>;
    transcribeWithTimestamps(audioPath: string): Promise<TimestampedResult>;
}

interface TranscriptionResult {
    text: string;
    duration: number;
    confidence: number;
}
```

#### 3.2.4 实现方案
```javascript
const axios = require('axios');
const fs = require('fs');

async function transcribeAudio(audioPath) {
    const audioBuffer = fs.readFileSync(audioPath);
    
    const response = await axios.post(
        'https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription',
        {
            model: 'paraformer-realtime-v2',
            input: {
                audio: audioBuffer.toString('base64')
            }
        },
        {
            headers: {
                'Authorization': `Bearer ${process.env.ASR_API_KEY}`,
                'Content-Type': 'application/json'
            }
        }
    );
    
    return response.data.output.results;
}
```

#### 3.2.5 API端点
| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/asr/transcribe | 音频转文字 |
| POST | /api/asr/transcribe-file | 文件上传转文字 |

---

### 3.3 AI改写模块

#### 3.3.1 功能描述
使用阿里百炼 Qwen3.6-Plus 将原始文本改写为4种平台风格。

#### 3.3.2 API配置
```typescript
const AI_CONFIG = {
    apiKey: 'sk-f6ac834b16fd4fb5b5ff3d5685640e08',
    baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation',
    model: 'qwen-plus'
};
```

#### 3.3.3 改写风格配置
```typescript
const STYLE_PROMPTS = {
    xiaohongshu: `
        你是小红书爆款内容创作专家。请将以下内容改写为小红书风格：
        - 标题要吸睛，使用emoji和数字
        - 内容活泼有趣，多用emoji
        - 分段清晰，每段2-3句话
        - 结尾添加互动话题和标签
        - 建议配图位置和类型
    `,
    
    wechat: `
        你是公众号深度内容创作专家。请将以下内容改写为公众号风格：
        - 标题要有深度，引发思考
        - 使用层级标题（一、二、三...）
        - 内容详实，逻辑清晰
        - 适当引用数据和案例
        - 结尾有总结和引导关注
    `,
    
    weibo: `
        你是微博热点内容创作专家。请将以下内容改写为微博风格：
        - 控制在140-280字以内
        - 添加2-3个相关话题标签
        - 语言简洁有力
        - 适当使用emoji
        - 引导转发和评论
    `,
    
    douyin: `
        你是抖音短视频脚本创作专家。请将以下内容改写为抖音短视频脚本：
        - 开头3秒黄金钩子
        - 口语化表达，接地气
        - 添加镜头提示（景别、运镜）
        - 控制时长在30-60秒
        - 结尾有互动引导
        - 添加BGM和音效建议
    `
};
```

#### 3.3.4 接口设计
```typescript
interface AIRewriteService {
    rewrite(content: string, style: PlatformStyle): Promise<RewriteResult>;
    rewriteBatch(content: string, styles: PlatformStyle[]): Promise<Map<PlatformStyle, RewriteResult>>;
}

type PlatformStyle = 'xiaohongshu' | 'wechat' | 'weibo' | 'douyin';

interface RewriteResult {
    style: PlatformStyle;
    content: string;
    metadata: {
        wordCount: number;
        estimatedReadTime: number;
        tags?: string[];
    };
}
```

#### 3.3.5 实现方案
```javascript
async function rewriteContent(originalText, style) {
    const systemPrompt = STYLE_PROMPTS[style];
    
    const response = await axios.post(
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
        {
            model: 'qwen-plus',
            input: {
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: `请改写以下内容：\n\n${originalText}` }
                ]
            },
            parameters: {
                temperature: 0.8,
                top_p: 0.9,
                max_tokens: 2000
            }
        },
        {
            headers: {
                'Authorization': `Bearer ${process.env.AI_API_KEY}`,
                'Content-Type': 'application/json'
            }
        }
    );
    
    return response.data.output.text;
}
```

#### 3.3.6 API端点
| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/rewrite/single | 单风格改写 |
| POST | /api/rewrite/batch | 批量改写（4种风格） |
| POST | /api/rewrite/custom | 自定义Prompt改写 |

---

### 3.4 历史记录模块

#### 3.4.1 功能描述
保存用户的改写历史，支持查看、搜索和删除。

#### 3.4.2 数据模型
```typescript
interface HistoryRecord {
    id: string;
    createdAt: Date;
    sourceUrl: string;
    sourceTitle: string;
    originalText: string;
    rewrites: {
        xiaohongshu: string;
        wechat: string;
        weibo: string;
        douyin: string;
    };
    tags: string[];
    favorite: boolean;
}
```

#### 3.4.3 API端点
| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/history | 获取历史列表 |
| GET | /api/history/:id | 获取单条记录 |
| DELETE | /api/history/:id | 删除记录 |
| PATCH | /api/history/:id/favorite | 收藏/取消收藏 |
| GET | /api/history/search | 搜索历史 |

---

## 四、数据库设计

### 4.1 表结构

#### 4.1.1 视频信息表 (videos)
```sql
CREATE TABLE videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bvid VARCHAR(20) UNIQUE NOT NULL,
    title VARCHAR(500) NOT NULL,
    author VARCHAR(100),
    description TEXT,
    duration INTEGER,
    cover_url VARCHAR(500),
    audio_path VARCHAR(500),
    subtitle_text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 4.1.2 改写记录表 (rewrites)
```sql
CREATE TABLE rewrites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id INTEGER,
    original_text TEXT NOT NULL,
    xiaohongshu_content TEXT,
    wechat_content TEXT,
    weibo_content TEXT,
    douyin_content TEXT,
    favorite BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (video_id) REFERENCES videos(id)
);
```

#### 4.1.3 任务队列表 (tasks)
```sql
CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    input_data TEXT,
    output_data TEXT,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME
);
```

---

## 五、前端设计

### 5.1 页面结构
```
┌─────────────────────────────────────────────────────────────┐
│  Logo    AI内容创作助手              [历史记录] [设置]      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  📹 请输入B站视频链接                                │   │
│  │  ┌─────────────────────────────────────────────┐    │   │
│  │  │ https://www.bilibili.com/video/BV...       │ 🔍 │   │
│  │  └─────────────────────────────────────────────┘    │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 📺 视频预览                                          │   │
│  │ 标题: xxx                                           │   │
│  │ 作者: xxx  时长: xx:xx                              │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ [小红书] [公众号] [微博] [抖音]                      │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                                                     │   │
│  │  改写内容展示区域                                    │   │
│  │                                                     │   │
│  │                          [📋 复制] [⭐ 收藏]        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 组件结构
```
src/
├── components/
│   ├── common/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Modal.tsx
│   │   └── Toast.tsx
│   ├── layout/
│   │   ├── Header.tsx
│   │   └── Sidebar.tsx
│   ├── video/
│   │   ├── VideoInput.tsx
│   │   └── VideoPreview.tsx
│   ├── rewrite/
│   │   ├── TabPanel.tsx
│   │   ├── RewriteCard.tsx
│   │   └── StyleTabs.tsx
│   └── history/
│       ├── HistoryList.tsx
│       └── HistoryItem.tsx
├── pages/
│   ├── Home.tsx
│   └── History.tsx
├── hooks/
│   ├── useVideoCrawler.ts
│   ├── useASR.ts
│   └── useRewrite.ts
├── services/
│   ├── api.ts
│   ├── videoService.ts
│   └── rewriteService.ts
├── store/
│   └── useAppStore.ts
└── styles/
    └── globals.css
```

### 5.3 UI设计规范

#### 5.3.1 深色主题配色
```css
:root {
    --bg-primary: #0f0f23;
    --bg-secondary: #1a1a2e;
    --bg-tertiary: #16213e;
    --bg-glass: rgba(255, 255, 255, 0.05);
    
    --text-primary: #ffffff;
    --text-secondary: #a0a0a0;
    --text-muted: #6b6b6b;
    
    --accent-primary: #6366f1;
    --accent-secondary: #8b5cf6;
    --accent-gradient: linear-gradient(135deg, #6366f1, #8b5cf6);
    
    --border-color: rgba(255, 255, 255, 0.1);
    --shadow-glass: 0 8px 32px rgba(0, 0, 0, 0.3);
}
```

#### 5.3.2 毛玻璃效果
```css
.glass-card {
    background: var(--bg-glass);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--border-color);
    border-radius: 16px;
    box-shadow: var(--shadow-glass);
}

.glass-button {
    background: rgba(99, 102, 241, 0.2);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(99, 102, 241, 0.3);
    transition: all 0.3s ease;
}

.glass-button:hover {
    background: rgba(99, 102, 241, 0.4);
    transform: translateY(-2px);
}
```

#### 5.3.3 平台主题色
```css
.platform-xiaohongshu { --platform-color: #ff2442; }
.platform-wechat { --platform-color: #07c160; }
.platform-weibo { --platform-color: #ff8200; }
.platform-douyin { --platform-color: #000000; }
```

---

## 六、API接口文档

### 6.1 完整API列表

| 模块 | 方法 | 路径 | 描述 |
|------|------|------|------|
| 视频 | POST | /api/video/info | 获取视频信息 |
| 视频 | POST | /api/video/process | 处理视频（爬取+ASR） |
| ASR | POST | /api/asr/transcribe | 音频转文字 |
| 改写 | POST | /api/rewrite/single | 单风格改写 |
| 改写 | POST | /api/rewrite/batch | 批量改写 |
| 历史 | GET | /api/history | 获取历史列表 |
| 历史 | GET | /api/history/:id | 获取详情 |
| 历史 | DELETE | /api/history/:id | 删除记录 |

### 6.2 接口详情

#### 6.2.1 处理视频
```typescript
POST /api/video/process

Request:
{
    "url": "https://www.bilibili.com/video/BV1xx411c7mD"
}

Response:
{
    "code": 0,
    "data": {
        "videoInfo": {
            "bvid": "BV1xx411c7mD",
            "title": "视频标题",
            "author": "作者名",
            "duration": 600
        },
        "transcription": {
            "text": "转录文本内容...",
            "duration": 600
        }
    }
}
```

#### 6.2.2 批量改写
```typescript
POST /api/rewrite/batch

Request:
{
    "text": "原始文本内容",
    "styles": ["xiaohongshu", "wechat", "weibo", "douyin"]
}

Response:
{
    "code": 0,
    "data": {
        "xiaohongshu": {
            "content": "改写内容...",
            "wordCount": 500
        },
        "wechat": { ... },
        "weibo": { ... },
        "douyin": { ... }
    }
}
```

---

## 七、项目结构

```
ai-content-assistant/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── tailwind.config.js
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   │   ├── videoController.ts
│   │   │   ├── asrController.ts
│   │   │   ├── rewriteController.ts
│   │   │   └── historyController.ts
│   │   ├── services/
│   │   │   ├── crawlerService.ts
│   │   │   ├── asrService.ts
│   │   │   ├── rewriteService.ts
│   │   │   └── storageService.ts
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── utils/
│   │   ├── config/
│   │   └── app.ts
│   ├── package.json
│   └── tsconfig.json
│
├── crawler/
│   ├── bilibili/
│   │   ├── videoCrawler.ts
│   │   ├── audioDownloader.ts
│   │   └── subtitleExtractor.ts
│   └── utils/
│
├── shared/
│   └── types/
│
├── docs/
│   └── API.md
│
├── .env.example
├── package.json
└── README.md
```

---

## 八、环境配置

### 8.1 环境变量
```env
# 服务配置
PORT=3000
NODE_ENV=development

# 阿里百炼 API
ASR_API_KEY=sk-f6ac834b16fd4fb5b5ff3d5685640e08
AI_API_KEY=sk-f6ac834b16fd4fb5b5ff3d5685640e08

# 数据库
DATABASE_URL=./data/app.db

# 文件存储
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=100MB
```

### 8.2 依赖安装

#### 前端依赖
```json
{
    "dependencies": {
        "react": "^18.2.0",
        "react-dom": "^18.2.0",
        "react-router-dom": "^6.20.0",
        "zustand": "^4.4.0",
        "axios": "^1.6.0",
        "react-query": "^5.8.0",
        "framer-motion": "^10.16.0",
        "react-hot-toast": "^2.4.0"
    },
    "devDependencies": {
        "typescript": "^5.3.0",
        "vite": "^5.0.0",
        "tailwindcss": "^3.3.0",
        "@types/react": "^18.2.0"
    }
}
```

#### 后端依赖
```json
{
    "dependencies": {
        "express": "^4.18.0",
        "cors": "^2.8.5",
        "axios": "^1.6.0",
        "puppeteer": "^21.5.0",
        "better-sqlite3": "^9.2.0",
        "multer": "^1.4.5",
        "uuid": "^9.0.0",
        "dotenv": "^16.3.0"
    },
    "devDependencies": {
        "typescript": "^5.3.0",
        "ts-node": "^10.9.0",
        "nodemon": "^3.0.0",
        "@types/express": "^4.17.0"
    }
}
```

---

## 九、开发计划

### 9.1 开发阶段

#### 第一阶段：基础框架搭建（3天）
- [ ] 初始化前后端项目
- [ ] 配置开发环境
- [ ] 搭建基础UI框架
- [ ] 实现深色主题和毛玻璃效果

#### 第二阶段：核心功能开发（5天）
- [ ] 实现B站视频爬取
- [ ] 集成阿里百炼ASR
- [ ] 实现AI改写功能
- [ ] 完成前端Tab切换

#### 第三阶段：功能完善（3天）
- [ ] 实现历史记录功能
- [ ] 添加一键复制
- [ ] 优化用户体验
- [ ] 错误处理和提示

#### 第四阶段：测试与优化（2天）
- [ ] 单元测试
- [ ] 性能优化
- [ ] Bug修复
- [ ] 文档完善

### 9.2 技术难点与解决方案

| 难点 | 解决方案 |
|------|----------|
| B站反爬机制 | 使用Puppeteer模拟真实浏览器行为 |
| 大文件上传 | 分片上传+进度显示 |
| AI响应时间长 | 流式输出+加载动画 |
| 并发处理 | 任务队列+状态管理 |

---

## 十、安全考虑

### 10.1 API密钥保护
- 使用环境变量存储密钥
- 后端代理所有API请求
- 禁止前端直接调用外部API

### 10.2 输入验证
```javascript
const Joi = require('joi');

const videoUrlSchema = Joi.string().pattern(
    /^https?:\/\/(www\.)?bilibili\.com\/video\/(BV|av)[a-zA-Z0-9]+/
);
```

### 10.3 速率限制
```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100
});

app.use('/api/', limiter);
```

---

## 十一、部署方案

### 11.1 服务器环境要求
| 项目 | 最低配置 | 推荐配置 |
|------|----------|----------|
| CPU | 2核 | 4核+ |
| 内存 | 4GB | 8GB+ |
| 硬盘 | 40GB SSD | 100GB SSD |
| 系统 | Ubuntu 20.04+ / CentOS 7+ | Ubuntu 22.04 LTS |
| Node.js | v18.x | v20.x LTS |

### 11.2 后端部署（PM2）

#### 11.2.1 安装Node.js
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

node -v
npm -v
```

#### 11.2.2 安装PM2
```bash
sudo npm install -g pm2

pm2 startup
pm2 install pm2-logrotate
```

#### 11.2.3 部署后端代码
```bash
cd /var/www
git clone <your-repo> ai-content-assistant
cd ai-content-assistant/backend

npm install
npm run build

cp .env.example .env
vim .env
```

#### 11.2.4 PM2配置文件
```javascript
const ecosystem.config.js = {
    apps: [{
        name: 'ai-content-api',
        script: 'dist/app.js',
        instances: 'max',
        exec_mode: 'cluster',
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        env: {
            NODE_ENV: 'production',
            PORT: 3000
        },
        env_production: {
            NODE_ENV: 'production'
        },
        error_file: './logs/error.log',
        out_file: './logs/out.log',
        log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }]
};

module.exports = ecosystem.config.js;
```

#### 11.2.5 启动服务
```bash
pm2 start ecosystem.config.js --env production
pm2 save
pm2 monit
```

#### 11.2.6 常用PM2命令
```bash
pm2 list
pm2 logs ai-content-api
pm2 restart ai-content-api
pm2 stop ai-content-api
pm2 delete ai-content-api
pm2 reload ai-content-api
```

### 11.3 前端部署

#### 11.3.1 构建静态文件
```bash
cd /var/www/ai-content-assistant/frontend

npm install
npm run build
```

构建产物在 `dist/` 目录。

#### 11.3.2 方案A：Nginx部署（推荐）

**安装Nginx：**
```bash
sudo apt update
sudo apt install nginx
```

**Nginx配置：**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    root /var/www/ai-content-assistant/frontend/dist;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location /api {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }
    
    location /uploads {
        alias /var/www/ai-content-assistant/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
    gzip_min_length 1000;
}
```

**启用配置：**
```bash
sudo ln -s /etc/nginx/sites-available/ai-content /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 11.3.3 方案B：Vercel/Netlify部署

**Vercel部署：**
```bash
npm install -g vercel
cd frontend
vercel --prod
```

**Netlify部署：**
```bash
npm install -g netlify-cli
cd frontend
netlify deploy --prod
```

**注意：** 前端部署到Vercel/Netlify时，需要配置API代理或使用CORS。

### 11.4 SSL证书配置（Let's Encrypt）

```bash
sudo apt install certbot python3-certbot-nginx

sudo certbot --nginx -d your-domain.com

sudo certbot renew --dry-run
```

### 11.5 防火墙配置

```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
sudo ufw status
```

### 11.6 自动化部署脚本

```bash
#!/bin/bash
set -e

PROJECT_DIR="/var/www/ai-content-assistant"
BACKUP_DIR="/var/backups/ai-content"

echo "开始部署..."

cd $PROJECT_DIR
git pull origin main

echo "更新后端..."
cd backend
npm install --production
npm run build
pm2 reload ai-content-api

echo "更新前端..."
cd ../frontend
npm install
npm run build

echo "清理旧备份..."
find $BACKUP_DIR -type f -mtime +7 -delete

echo "部署完成！"
pm2 status
```

### 11.7 目录结构（生产环境）
```
/var/www/ai-content-assistant/
├── frontend/
│   ├── dist/
│   └── ...
├── backend/
│   ├── dist/
│   ├── logs/
│   └── ...
├── data/
│   └── app.db
├── uploads/
│   └── audio/
└── ecosystem.config.js
```

### 11.8 监控与日志

#### 11.8.1 PM2监控
```bash
pm2 monit
pm2 info ai-content-api
```

#### 11.8.2 日志管理
```bash
pm2 logs ai-content-api --lines 100
pm2 flush
```

#### 11.8.3 日志轮转配置
```bash
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
pm2 set pm2-logrotate:compress true
```

### 11.9 更新部署流程

```bash
cd /var/www/ai-content-assistant
git pull

cd backend && npm install && npm run build && pm2 reload ai-content-api

cd ../frontend && npm install && npm run build

echo "部署完成"
```

---

## 十二、后续扩展

### 12.1 功能扩展
- 支持更多视频平台（抖音、YouTube等）
- 添加内容审核功能
- 支持自定义改写模板
- 添加团队协作功能
- 支持定时发布

### 12.2 性能优化
- Redis缓存热门内容
- CDN加速静态资源
- 数据库读写分离
- 微服务架构拆分

---

## 附录

### A. 参考文档
- [阿里百炼API文档](https://help.aliyun.com/zh/dashscope/)
- [B站API文档](https://github.com/SocialSisterYi/bilibili-API-collect)
- [React官方文档](https://react.dev/)
- [Tailwind CSS文档](https://tailwindcss.com/)

### B. 常见问题

**Q: B站视频爬取失败怎么办？**
A: 检查网络连接，确保Puppeteer配置正确，可能需要添加代理。

**Q: ASR转写速度慢怎么办？**
A: 可以先尝试获取视频自带字幕，如果没有字幕再使用ASR。

**Q: AI改写质量不满意怎么办？**
A: 可以调整Prompt模板，或提供更多上下文信息。

---

*文档版本: v1.0*
*最后更新: 2026-04-28*
