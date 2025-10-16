import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import fastifyJWT from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import path from 'path';
import { env } from './config/env';
import registerRoutes from './routes/index';
import { authMiddleware } from './middlewares/auth.middleware';
import { SyncSchedulerService } from './services/sync-scheduler.service';

async function buildServer() {
  const server = Fastify({ 
    logger: env.NODE_ENV === 'production' ? false : {
      level: 'warn'
    },
    disableRequestLogging: true
  });

  // Registrar plugins
  await server.register(cors, { 
    origin: true,
    credentials: true 
  });

  await server.register(fastifyJWT, {
    secret: env.JWT_SECRET
  });

  await server.register(fastifyMultipart, {
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB
    }
  });

  // Middleware de autenticação
  server.decorate('authenticate', authMiddleware);

  // Servir arquivos estáticos
  await server.register(fastifyStatic, {
    root: path.join(process.cwd(), 'uploads'),
    prefix: '/uploads/'
  });

  // Registrar todas as rotas
  await registerRoutes(server);
  
  return server;
}

const start = async () => {
  try {
    const server = await buildServer();
    const port = env.PORT || 3333;
    const host = env.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost';
    
    await server.listen({ port, host });
    
    server.log.info(`🚀 Server running at http://${host}:${port}`);
    server.log.info(`📚 API Documentation available at http://${host}:${port}/docs`);
    server.log.info(`🏥 Health check at http://${host}:${port}/health`);

    // Inicializar o scheduler de sincronização automática
    const syncScheduler = new SyncSchedulerService();
    syncScheduler.startScheduler();
    server.log.info(`⏰ Sync scheduler iniciado - executa a cada 30 minutos`);

    // Graceful shutdown
    process.on('SIGINT', async () => {
      server.log.info('Received SIGINT, shutting down gracefully');
      await server.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      server.log.info('Received SIGTERM, shutting down gracefully');
      await server.close();
      process.exit(0);
    });
    
  } catch (err) {
    console.error('Error starting server:', err);
    process.exit(1);
  }
};

start();
