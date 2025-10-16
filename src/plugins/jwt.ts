import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
export default fp(async (fastify, opts) => {
  const secret = process.env.JWT_SECRET || 'replace-me';
  await fastify.register(fastifyJwt, {
    secret
  });
  fastify.decorate('authenticate', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.send(err);
    }
  });
});
