import { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const createMerchantSchema = z.object({
  businessName: z.string().min(2),
  kaspaAddress: z.string().min(10)
});

const merchantRoutes: FastifyPluginAsync = async (app) => {
  app.get("/me", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const userId = request.user.sub;

    const merchant = await app.prisma.merchant.findUnique({
      where: { userId },
      include: { places: true }
    });

    if (!merchant) {
      return reply.notFound("No merchant is associated with this account");
    }

    return { merchant };
  });

app.patch("/me", { preHandler: [app.authenticate] }, async (request: any, reply) => {
  const userId = request.user.sub

  const merchant = await app.prisma.merchant.findUnique({
    where: { userId }

  })

  if (!merchant) {
    return reply.code(404).send({
      message: "No merchant profile found for this account"
    })
  }

  const body = request.body as any

  const updatedMerchant = await app.prisma.merchant.update({
    where: { id: merchant.id },
    data: {
      businessName: body.businessName ?? merchant.businessName,
      kaspaAddress: body.kaspaAddress ?? merchant.kaspaAddress,
      description: body.description ?? merchant.description,
      category: body.category ?? merchant.category,
      addressLine1: body.addressLine1 ?? merchant.addressLine1,
      city: body.city ?? merchant.city,
      state: body.state ?? merchant.state,
      postalCode: body.postalCode ?? merchant.postalCode,
      country: body.country ?? merchant.country
    }
  })

  return {
    merchant: updatedMerchant
  }
})
  app.post("/", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const parsed = createMerchantSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const userId = request.user.sub;

    const existingMerchant = await app.prisma.merchant.findUnique({
      where: { userId }
    });

    if (existingMerchant) {
      return reply.conflict("User already has a merchant profile");
    }

    const merchant = await app.prisma.merchant.create({
      data: {
        userId,
        ...parsed.data
      }
    });

    return { merchant };
  });

  app.get("/:id", async (request: any, reply) => {
    const { id } = request.params;

    const merchant = await app.prisma.merchant.findUnique({
      where: { id },
      include: { places: true }
    });

    if (!merchant) {
      return reply.notFound("Merchant not found");
    }

    return { merchant };
  });
};

export default merchantRoutes;
