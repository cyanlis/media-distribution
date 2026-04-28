import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { config } from './config/index.js';
import { initDatabase } from './db/index.js';
import videoRoutes from './routes/video.js';
import rewriteRoutes from './routes/rewrite.js';
import historyRoutes from './routes/history.js';
import imageRoutes from './routes/image.js';
import frameRoutes from './routes/frame.js';

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const uploadDir = config.upload.dir;
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use('/uploads', express.static(uploadDir));

app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/video', videoRoutes);
app.use('/api/rewrite', rewriteRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/image', imageRoutes);
app.use('/api/frame', frameRoutes);

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Error:', err.message);
    res.status(500).json({
        code: 500,
        message: err.message || 'Internal Server Error',
    });
});

async function startServer() {
    try {
        await initDatabase();
        console.log('Database initialized');
        
        app.listen(config.port, () => {
            console.log(`Server running on port ${config.port}`);
            console.log(`Environment: ${config.nodeEnv}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer();

export default app;
