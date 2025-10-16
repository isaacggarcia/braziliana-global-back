import PDFDocument from 'pdfkit';
import { prisma } from '../plugins/prisma';

export async function createPackslipForOrder(orderId: number): Promise<Buffer> {
  const order = await prisma.order.findUnique({ where: { id: orderId }});
  if (!order) throw new Error('order not found');
  const doc = new PDFDocument({ size: 'A4', margin: 30 });
  const buffers: any[] = [];
  doc.on('data', (chunk) => buffers.push(chunk));
  doc.on('end', () => {});
  doc.fontSize(14).text('Packslip', { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Order external id: ${order.externalId}`);
  doc.moveDown();
  doc.fontSize(10).text('Raw metadata:');
  doc.fontSize(8).text(JSON.stringify(order.extendedMetadata || {}).substring(0, 2000));
  doc.end();
  await new Promise(res => doc.on('end', res));
  return Buffer.concat(buffers);
}
