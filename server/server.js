import { hasClerkKeys, isProduction } from './configs/env.js';
import express from 'express';
import cors from 'cors';
import { ensureDb } from './configs/db.js';
import { clerkMiddleware } from '@clerk/express';
import subscriptionRoutes from './routes/subscription.routes.js';
import aiRouter from './routes/aiRoutes.js';
import userRouter from './routes/userRoutes.js';
import brandRouter from './routes/brandRoutes.js';
import calendarRouter from './routes/calendarRoutes.js';

const app = express();

// Browsers may remember the CORS check, which otherwise adds a round trip to every call
app.use(cors({ maxAge: 86400 }));
// Generated websites, resumes and articles are sent back to the API as JSON
app.use(express.json({ limit: '10mb' }));

app.get('/', (req, res) => {
  res.send('Server is Live!');
});

// Starts connecting to the database while the session is being verified
app.use('/api', (req, res, next) => {
  ensureDb().catch(() => {}); // reported by the route's own call
  next();
});

if (hasClerkKeys) {
  app.use(clerkMiddleware());
} else if (isProduction) {
  console.error('Clerk keys are missing: authenticated routes will return 401');
} else {
  console.warn('Clerk keys are missing: every request runs as "dev-user"');
}

app.use('/api/ai', aiRouter);
app.use('/api/user', userRouter);
app.use('/api/brand', brandRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api', subscriptionRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

app.use((error, req, res, _next) => {
  const status = error.status || error.statusCode || 500;
  if (status >= 500) console.error('Unhandled error:', error);
  res.status(status).json({
    success: false,
    error: status >= 500 ? 'Internal server error' : error.message,
  });
});

// Conditionally listen only when not running in serverless environment
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export default app;
