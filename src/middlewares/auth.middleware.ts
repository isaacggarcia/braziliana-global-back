import { FastifyRequest, FastifyReply } from 'fastify';
import { verifyToken } from '../utils/auth';
import { prisma } from '../config/database';

export interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: number;
    email: string;
    role: string;
    name?: string;
  };
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Token de acesso requerido' });
    }
    
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    
    // Verificar se o usuário ainda existe e está ativo
    const user = await prisma.user.findFirst({
      where: {
        id: payload.userId,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        role: true,
        name: true,
      },
    });
    
    if (!user) {
      return reply.status(401).send({ error: 'Usuário não encontrado ou inativo' });
    }
    
    // Atualizar último login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });
    
    (request as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name || undefined
    };
  } catch (error) {
    return reply.status(401).send({ error: 'Token inválido' });
  }
}

export function requireRole(roles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const user = (request as AuthenticatedRequest).user;
    
    if (!user || !roles.includes(user.role)) {
      return reply.status(403).send({ error: 'Acesso negado' });
    }
  };
}
