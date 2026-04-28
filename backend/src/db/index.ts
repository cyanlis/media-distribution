import initSqlJs, { Database } from 'sql.js';
import path from 'path';
import fs from 'fs';
import { config } from '../config/index.js';

let db: Database;
let dbPath: string;

export async function initDatabase(): Promise<Database> {
    const SQL = await initSqlJs();
    
    dbPath = config.database.path;
    const dbDir = path.dirname(dbPath);
    
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }

    if (fs.existsSync(dbPath)) {
        const buffer = fs.readFileSync(dbPath);
        db = new SQL.Database(buffer);
    } else {
        db = new SQL.Database();
    }

    db.run(`
        CREATE TABLE IF NOT EXISTS videos (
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
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS rewrites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            video_id INTEGER,
            source_url VARCHAR(500),
            original_text TEXT NOT NULL,
            xiaohongshu_content TEXT,
            wechat_content TEXT,
            weibo_content TEXT,
            douyin_content TEXT,
            favorite BOOLEAN DEFAULT FALSE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (video_id) REFERENCES videos(id)
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type VARCHAR(50) NOT NULL,
            status VARCHAR(20) DEFAULT 'pending',
            input_data TEXT,
            output_data TEXT,
            error_message TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            completed_at DATETIME
        )
    `);

    saveDatabase();
    
    return db;
}

export function saveDatabase(): void {
    if (db && dbPath) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(dbPath, buffer);
    }
}

export function getDb(): Database {
    return db;
}

export default {
    initDatabase,
    saveDatabase,
    getDb,
};
