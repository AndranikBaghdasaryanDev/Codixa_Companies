import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { companyRouter } from './company.routes.js';
import { categoryRouter } from './category.routes.js';
import { roleRouter } from './role.routes.js';
import { userRouter } from './user.routes.js';
import { emailRouter } from './email.routes.js';
import {
  aiRouter,
  applicationRouter,
  auditRouter,
  cvRouter,
  favoriteRouter,
  jobRouter,
  leaderboardRouter,
  notificationRouter,
} from './platform.routes.js';

export const v1Router = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/companies', companyRouter);
v1Router.use('/categories', categoryRouter);
v1Router.use('/roles', roleRouter);
v1Router.use('/users', userRouter);
v1Router.use('/jobs', jobRouter);
v1Router.use('/cvs', cvRouter);
v1Router.use('/favorites', favoriteRouter);
v1Router.use('/applications', applicationRouter);
v1Router.use('/notifications', notificationRouter);
v1Router.use('/leaderboard', leaderboardRouter);
v1Router.use('/ai', aiRouter);
v1Router.use('/audit', auditRouter);
v1Router.use('/email', emailRouter);
