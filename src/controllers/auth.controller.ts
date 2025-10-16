import { FastifyRequest, FastifyReply } from 'fastify';
import { authService } from '../services/auth.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

export async function login(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { email, password } = request.body as { email: string; password: string };
    
    if (!email || !password) {
      return reply.status(400).send({ error: 'Email e senha são obrigatórios' });
    }
    
    const result = await authService.login(
      { email, password },
      request.ip,
      request.headers['user-agent']
    );
    
    return reply.send({
      success: true,
      data: result,
      message: 'Login realizado com sucesso'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro no login' 
    });
  }
}

export async function register(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { email, password, name, role } = request.body as {
      email: string;
      password: string;
      name?: string;
      role?: string;
    };
    
    if (!email || !password) {
      return reply.status(400).send({ error: 'Email e senha são obrigatórios' });
    }
    
    const result = await authService.register(
      { email, password, name, role },
      request.ip,
      request.headers['user-agent']
    );
    
    return reply.status(201).send({
      success: true,
      data: result,
      message: 'Usuário registrado com sucesso'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro no registro' 
    });
  }
}

export async function changePassword(request: AuthenticatedRequest, reply: FastifyReply) {
  try {
    const { currentPassword, newPassword } = request.body as {
      currentPassword: string;
      newPassword: string;
    };
    
    if (!currentPassword || !newPassword) {
      return reply.status(400).send({ error: 'Senha atual e nova senha são obrigatórias' });
    }
    
    await authService.changePassword(request.user.id, currentPassword, newPassword);
    
    return reply.send({
      success: true,
      message: 'Senha alterada com sucesso'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao alterar senha' 
    });
  }
}

export async function resetPassword(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { email } = request.body as { email: string };
    
    if (!email) {
      return reply.status(400).send({ error: 'Email é obrigatório' });
    }
    
    const result = await authService.resetPassword(email);
    
    return reply.send({
      success: true,
      data: result,
      message: 'Senha resetada com sucesso'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao resetar senha' 
    });
  }
}

export async function me(request: AuthenticatedRequest, reply: FastifyReply) {
  try {
    return reply.send({
      success: true,
      data: {
        user: request.user
      }
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: 'Erro interno do servidor' 
    });
  }
};
