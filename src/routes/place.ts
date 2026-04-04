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
      where: { userId }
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

  app.get("/mine", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const userId = request.user.sub;

    const merchant = await app.prisma.merchant.findUnique({
      where: { userId }
    });

    if (!merchant) {
      return reply.code(404).send({ message: "No merchant profile found for this account" });
    }

    const places = await app.prisma.place.findMany({
      where: {
        merchantId: merchant.id
      },
      include: {
        merchant: {
          select: {
            businessName: true,
            kaspaAddress: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return { places };
  });

  app.patch("/:id", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const { id } = request.params as { id: string };
    const userId = request.user.sub;
    const body = request.body as any;

    const merchant = await app.prisma.merchant.findUnique({
      where: { userId }
    });

    if (!merchant) {
      return reply.code(404).send({ message: "No merchant profile found for this account" });
    }

    const place = await app.prisma.place.findUnique({
      where: { id }
    });

    if (!place) {
      return reply.code(404).send({ message: "Place not found" });
    }

    if (place.merchantId !== merchant.id) {
      return reply.code(403).send({ message: "You do not have permission to update this place" });
    }

    const updateData: any = {};

    if (typeof body.name === "string") updateData.name = body.name;
    if (typeof body.category === "string") updateData.category = body.category;
    if (typeof body.description === "string" || body.description === null) updateData.description = body.description;
    if (typeof body.addressLine1 === "string") updateData.addressLine1 = body.addressLine1;
    if (typeof body.city === "string") updateData.city = body.city;
    if (typeof body.state === "string") updateData.state = body.state;
    if (typeof body.postalCode === "string") updateData.postalCode = body.postalCode;
    if (typeof body.country === "string") updateData.country = body.country;
    if (typeof body.latitude === "number") updateData.latitude = body.latitude;
    if (typeof body.longitude === "number") updateData.longitude = body.longitude;
    if (typeof body.isActive === "boolean") updateData.isActive = body.isActive;

    if (Object.keys(updateData).length === 0) {
      return reply.code(400).send({ message: "No valid fields provided for update" });
    }

    const updatedPlace = await app.prisma.place.update({
      where: { id },
      data: updateData
    });

    return { place: updatedPlace };
  });

  app.delete("/:id", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const { id } = request.params as { id: string };
    const userId = request.user.sub;

    const merchant = await app.prisma.merchant.findUnique({
      where: { userId }
    });

    if (!merchant) {
      return reply.code(404).send({ message: "No merchant profile found for this account" });
    }

    const place = await app.prisma.place.findUnique({
      where: { id }
    });

    if (!place) {
      return reply.code(404).send({ message: "Place not found" });
    }

    if (place.merchantId !== merchant.id) {
      return reply.code(403).send({ message: "You do not have permission to delete this place" });
    }

    await app.prisma.place.delete({
      where: { id }
    });

    return { success: true };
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
            kaspaAddress: true
          }
        }
      }
    });

    return { places };
  });
};

export default placeRoutes;
