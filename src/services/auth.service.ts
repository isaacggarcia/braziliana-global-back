import { prisma } from '../config/database';
import { hashPassword, comparePassword, generateToken } from '../utils/auth';
import { logActivity } from '../utils/logger';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name?: string;
  role?: string;
}

export class AuthService {
  async login(data: LoginRequest, ipAddress?: string, userAgent?: string) {
    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });
    
    if (!user || !user.isActive) {
      throw new Error('Usuário não encontrado ou inativo');
    }
    
    const isPasswordValid = await comparePassword(data.password, user.password);
    
    if (!isPasswordValid) {
      await logActivity({
        action: 'login_failed',
        entity: 'user',
        entityId: user.id.toString(),
        description: `Tentativa de login falhada para ${data.email}`,
        ipAddress,
        userAgent,
      });
      
      throw new Error('Credenciais inválidas');
    }
    
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    
    // Atualizar lastLogin de forma assíncrona (não bloqueia o login)
    prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    }).catch(err => {
      console.error('Erro ao atualizar lastLogin:', err);
      // Não falha o login se não conseguir atualizar
    });
    
    // Log de atividade também assíncrono
    logActivity({
      userId: user.id,
      action: 'login',
      entity: 'user',
      entityId: user.id.toString(),
      description: `Login realizado com sucesso`,
      ipAddress,
      userAgent,
    }).catch(err => {
      console.error('Erro ao registrar log:', err);
    });
    
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }
  
  async register(data: RegisterRequest, ipAddress?: string, userAgent?: string) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });
    
    if (existingUser) {
      throw new Error('Email já está em uso');
    }
    
    const hashedPassword = await hashPassword(data.password);
    
    const user = await prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        name: data.name,
        role: data.role || 'user',
      },
    });
    
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    
    await logActivity({
      userId: user.id,
      action: 'register',
      entity: 'user',
      entityId: user.id.toString(),
      description: `Novo usuário registrado: ${data.email}`,
      ipAddress,
      userAgent,
    });
    
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }
  
  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    
    if (!user) {
      throw new Error('Usuário não encontrado');
    }
    
    const isCurrentPasswordValid = await comparePassword(currentPassword, user.password);
    
    if (!isCurrentPasswordValid) {
      throw new Error('Senha atual incorreta');
    }
    
    const hashedNewPassword = await hashPassword(newPassword);
    
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedNewPassword },
    });
    
    await logActivity({
      userId,
      action: 'password_change',
      entity: 'user',
      entityId: userId.toString(),
      description: 'Senha alterada com sucesso',
    });
  }
  
  async resetPassword(email: string) {
    const user = await prisma.user.findUnique({
      where: { email },
    });
    
    if (!user) {
      throw new Error('Usuário não encontrado');
    }
    
    // Aqui você implementaria o envio de email com token de reset
    // Por simplicidade, vamos apenas gerar uma nova senha temporária
    const tempPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await hashPassword(tempPassword);
    
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });
    
    await logActivity({
      action: 'password_reset',
      entity: 'user',
      entityId: user.id.toString(),
      description: `Reset de senha solicitado para ${email}`,
    });
    
    return { tempPassword };
  }
}

export const authService = new AuthService();
