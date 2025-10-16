import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database';

export async function getConfigs(request: FastifyRequest, reply: FastifyReply) {
  try {
    const configs = await prisma.config.findMany();
    return reply.send({ success: true, data: configs });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao buscar configurações' 
    });
  }
}

export async function createConfig(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { key, value } = request.body as { key: string; value: string };
    const config = await prisma.config.create({ data: { key, value } });
    return reply.send({ success: true, data: config });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao criar configuração' 
    });
  }
}

export async function getConfigByKey(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { key } = request.params as { key: string };
    const config = await prisma.config.findUnique({ where: { key } });
    if (!config) {
      return reply.status(404).send({ success: false, error: 'Configuração não encontrada' });
    }
    return reply.send({ success: true, data: config });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao buscar configuração' 
    });
  }
}

export async function updateConfig(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { key } = request.params as { key: string };
    const { value } = request.body as { value: string };
    const config = await prisma.config.update({ 
      where: { key }, 
      data: { value } 
    });
    return reply.send({ success: true, data: config });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao atualizar configuração' 
    });
  }
}

export async function deleteConfig(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { key } = request.params as { key: string };
    await prisma.config.delete({ where: { key } });
    return reply.send({ success: true, message: 'Configuração removida' });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao remover configuração' 
    });
  }
}
