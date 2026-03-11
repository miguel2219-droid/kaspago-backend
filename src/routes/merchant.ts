import { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const createMerchantSchema = z.object({
  businessName: z.string().min(2),
  handle: z.string().min(3).max(30).regex(/^[a-z0-9-_]+$/),
  description: z.string().optional(),
  kaspaAddress: z.string().min(10)
});

const merchantRoutes: FastifyPluginAsync = async (app) => {
  app.post("/", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const parsed = createMerchantSchema.safeParse(request.body);
    if (!parsed.success) {
     return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const userId = request.user.sub;

    const existingMerchant = await app.prisma.merchant.findUnique({
      where: { ownerUserId: userId }
    });

    if (existingMerchant) {
      return reply.conflict("User already has a merchant profile");
    }

    const merchant = await app.prisma.merchant.create({
      data: {
        ownerUserId: userId,
        ...parsed.data
      }
    });

    await app.prisma.user.update({
      where: { id: userId },
      data: { role: "MERCHANT" }
    });

    return { merchant };
  });

  app.get("/:handle", async (request: any, reply) => {
    const { handle } = request.params;

    const merchant = await app.prisma.merchant.findUnique({
      where: { handle },
      include: { places: true }
    });

    if (!merchant) {
      return reply.notFound("Merchant not found");
    }

    return { merchant };
  });
};

export default merchantRoutes;
