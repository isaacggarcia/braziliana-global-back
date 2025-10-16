import { FastifyReply, FastifyRequest } from 'fastify';
import { createPackslipForOrder } from '../services/pdf.service';
import { prisma } from '../config/database';
import { packslipService } from '../services/packslip.service';

export const generatePackslipController = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = request.body as any;
  if (!body.orderId) return reply.status(400).send({ error: 'orderId required' });
  const pdf = await createPackslipForOrder(body.orderId);
  const created = await prisma.packslip.create({ data: { orderId: body.orderId, filename: `packslip-${body.orderId}.pdf`, pdfPath: `/tmp/packslip-${body.orderId}.pdf`, pdfSize: pdf.length, template: 'default', language: 'pt-BR' }});
  return reply.send({ id: created.id });
};

export const downloadPackslipController = async (request: FastifyRequest, reply: FastifyReply) => {
  const params = request.params as any;
  const p = await prisma.packslip.findUnique({ where: { id: Number(params.id) } });
  if (!p) return reply.status(404).send({ error: 'not found' });
  reply.header('Content-Type', 'application/pdf');
  const fs = require('fs');
  const pdfBuffer = fs.readFileSync(p.pdfPath);
  return reply.send(pdfBuffer);
};

export const getPackslips = async (request: FastifyRequest, reply: FastifyReply) => {
  const packslips = await prisma.packslip.findMany({ orderBy: { createdAt: 'desc' } });
  return reply.send(packslips);
};

export const generatePackslip = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = request.body as any;
  const packslip = await packslipService.generatePackslip(body);
  return reply.send(packslip);
};

export const getPackslipById = async (request: FastifyRequest, reply: FastifyReply) => {
  const { id } = request.params as { id: string };
  const packslip = await prisma.packslip.findUnique({ where: { id: parseInt(id) } });
  if (!packslip) return reply.status(404).send({ error: 'Packslip not found' });
  return reply.send(packslip);
};

export const downloadPackslip = downloadPackslipController;

export const regeneratePackslip = async (request: FastifyRequest, reply: FastifyReply) => {
  const { id } = request.params as { id: string };
  const packslip = await packslipService.regeneratePackslip(parseInt(id));
  return reply.send(packslip);
};

export const deletePackslip = async (request: FastifyRequest, reply: FastifyReply) => {
  const { id } = request.params as { id: string };
  await prisma.packslip.delete({ where: { id: parseInt(id) } });
  return reply.send({ success: true });
};
