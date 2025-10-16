import { FastifyInstance } from 'fastify';
import {
  listDepartures,
  createDeparture,
  getDeparture,
  confirmDeparture,
  getAirlines
} from '../controllers/departure.controller';

export async function departureRoutes(fastify: FastifyInstance) {
  // Listar embarques
  fastify.get('/', listDepartures);

  // Criar embarque
  fastify.post('/', createDeparture);

  // Buscar embarque por ID
  fastify.get('/:id', getDeparture);

  // Confirmar embarque nos Correios
  fastify.post('/:id/confirm', confirmDeparture);
}

export async function airlineRoutes(fastify: FastifyInstance) {
  // Listar companhias aéreas
  fastify.get('/', getAirlines);
}
