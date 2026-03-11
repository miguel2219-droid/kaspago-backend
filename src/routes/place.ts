import { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const createPlaceSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  description: z.string().optional(),
  addressLine1: z.string().min(3),
  city: z.string().min(2),
  state: z.string().min(2),
  postalCode: z.string().min(2),
  country: z.string().min(2),
  latitude: z.number(),
  longitude: z.number()
});

const placeRoutes: FastifyPluginAsync = async (app) => {
  app.post("/", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const parsed = createPlaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const userId = request.user.sub;

    const merchant = await app.prisma.merchant.findUnique({
      where: { ownerUserId: userId }
    });

    if (!merchant) {
      return reply.forbidden("Merchant profile required");
    }

    const place = await app.prisma.place.create({
      data: {
        merchantId: merchant.id,
        ...parsed.data
      }
    });

    return { place };
  });

  app.get("/", async (request: any) => {
    const { city, state, category } = request.query || {};

    const places = await app.prisma.place.findMany({
      where: {
        isActive: true,
        ...(city ? { city } : {}),
        ...(state ? { state } : {}),
        ...(category ? { category } : {})
      },
      include: {
        merchant: {
          select: {
            businessName: true,
            handle: true,
            kaspaAddress: true
          }
        }
      }
    });

    return { places };
  });

  app.get("/:id", async (request: any, reply) => {
    const { id } = request.params;

    const place = await app.prisma.place.findUnique({
      where: { id },
      include: {
        merchant: true
      }
    });

    if (!place) {
      return reply.notFound("Place not found");
    }

    return { place };
  });
};

export default placeRoutes;
