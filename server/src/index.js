import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import productRoutes from './routes/products.js';
import locationRoutes from './routes/locations.js';
import batchRoutes from './routes/batches.js';
import shipmentRoutes from './routes/shipments.js';
import traceRoutes from './routes/trace.js';
import inspectionRoutes from './routes/inspections.js';
import defectRoutes from './routes/defects.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';
import auditRoutes from './routes/audit.js';
import searchRoutes from './routes/search.js';
import notificationRoutes from './routes/notifications.js';
import publicRoutes from './routes/public.js';
import analyticsRoutes from './routes/analytics.js';
import recallRoutes from './routes/recall.js';
import { errorHandler } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1); // real visitor IP behind Render's proxy (rate limits)
app.use(cors({ origin: (process.env.CLIENT_URL || '').split(',').map((s) => s.trim()).filter(Boolean) }));
app.use(express.json({ limit: '8mb' })); // allows inspection attachments

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/shipments', shipmentRoutes);
app.use('/api/trace', traceRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/defects', defectRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/recall', recallRoutes);

app.use(errorHandler);

// Safety net: one failed request must never crash the whole server
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err?.message || err));
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err?.message || err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 TraceIQ API on http://localhost:${PORT}`));
