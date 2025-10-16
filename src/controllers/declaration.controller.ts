import { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../config/database';

export const createDeclaration = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = request.body as any;
  if (!body.orderId) return reply.status(400).send({ error: 'orderId required' });
  
  const created = await prisma.declaration.create({ 
    data: { 
      orderId: body.orderId,
      senderName: body.senderName || '',
      senderAddress: body.senderAddress || '',
      senderCity: body.senderCity || '',
      senderState: body.senderState || '',
      senderZip: body.senderZip || '',
      senderCountry: body.senderCountry || 'BR',
      recipientName: body.recipientName || '',
      recipientAddress: body.recipientAddress || '',
      recipientCity: body.recipientCity || '',
      recipientState: body.recipientState || '',
      recipientZip: body.recipientZip || '',
      recipientCountry: body.recipientCountry || 'US',
      items: body.items || [],
      totalValue: body.totalValue || 0,
      totalWeight: body.totalWeight || 0,
      shippingType: body.shippingType || 'commercial'
    }
  });
  return reply.send(created);
};

export const listDeclarations = async (request: FastifyRequest, reply: FastifyReply) => {
  const list = await prisma.declaration.findMany({ orderBy: { createdAt: 'desc' } });
  return reply.send(list);
};

export const getDeclarations = listDeclarations;

export async function getDeclarationById(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    const declaration = await prisma.declaration.findUnique({ where: { id: parseInt(id) } });
    if (!declaration) {
      return reply.status(404).send({ success: false, error: 'Declaração não encontrada' });
    }
    return reply.send({ success: true, data: declaration });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao buscar declaração' 
    });
  }
}

export async function updateDeclaration(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    const body = request.body as any;
    const declaration = await prisma.declaration.update({ 
      where: { id: parseInt(id) }, 
      data: body 
    });
    return reply.send({ success: true, data: declaration });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao atualizar declaração' 
    });
  }
}

export async function deleteDeclaration(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    await prisma.declaration.delete({ where: { id: parseInt(id) } });
    return reply.send({ success: true, message: 'Declaração removida' });
  } catch (error) {
    return reply.status(500).send({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Erro ao remover declaração' 
    });
  }
}
