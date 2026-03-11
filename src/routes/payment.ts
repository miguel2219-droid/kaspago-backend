import { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const createPaymentSchema = z.object({
  placeId: z.string().optional(),
  amountSompi: z.union([z.number().int().positive(), z.string()]),
  memo: z.string().optional(),
  reference: z.string().optional(),
  expiresAt: z.string().datetime().optional()
});

const paymentRoutes: FastifyPluginAsync = async (app) => {
  app.post("/request", { preHandler: [app.authenticate] }, async (request: any, reply) => {
    const parsed = createPaymentSchema.safeParse(request.body);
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

    const payment = await app.prisma.paymentRequest.create({
      data: {
        merchantId: merchant.id,
        placeId: parsed.data.placeId,
        amountSompi: BigInt(parsed.data.amountSompi),
        memo: parsed.data.memo,
        reference: parsed.data.reference,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null
      }
    });

    return {
      paymentRequest: {
        id: payment.id,
        merchantId: payment.merchantId,
        placeId: payment.placeId,
        amountSompi: payment.amountSompi.toString(),
        currency: payment.currency,
        memo: payment.memo,
        reference: payment.reference,
        status: payment.status,
        expiresAt: payment.expiresAt
      }
    };
  });

  app.get("/:id", async (request: any, reply) => {
    const { id } = request.params;

    const payment = await app.prisma.paymentRequest.findUnique({
      where: { id },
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

    if (!payment) {
      return reply.notFound("Payment request not found");
    }

    return {
      paymentRequest: {
        ...payment,
        amountSompi: payment.amountSompi.toString()
      }
    };
  });
};

export default paymentRoutes;
