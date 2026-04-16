import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import authRoutes from './modules/auth/controller/auth.controller';
import accountRoutes from './modules/accounts/controller/account.controller';
import paymentRoutes from './modules/payments/controller/payment.controller';
import transactionRoutes from './modules/transactions/controller/transaction.controller';
import notificationRoutes from './modules/notifications/controller/notification.controller';
import reportRoutes from './modules/reporting/controller/report.controller';
import { errorHandler, rateLimiter } from './shared/middleware';
import { loadDatabaseConfig } from './config/database';

dotenv.config();

// Validate required database configuration before starting the server so
// missing env vars fail fast with a clear message instead of crashing deep
// inside the driver (see issue #110).
loadDatabaseConfig();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(rateLimiter());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '2.1.0',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

app.listen(PORT, () => {
  console.log(`FinServ Platform running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

export default app;
