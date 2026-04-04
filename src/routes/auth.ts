import { FastifyPluginAsync } from "fastify";
import bcrypt from "bcrypt";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(2),
  businessName: z.string().min(2),
  kaspaAddress: z.string().min(3)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/register", async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const { displayName, email, password, businessName, kaspaAddress } = parsed.data;

    const existingUser = await app.prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return reply.badRequest("User already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await app.prisma.user.create({
      data: {
        displayName,
        email,
        password: hashedPassword
      }
    });

    const merchant = await app.prisma.merchant.create({
      data: {
        businessName,
        kaspaAddress,

        // Use the correct field name for your Prisma schema:
        userId: user.id
        // or ownerUserId: user.id
      }
    });

    const token = await reply.jwtSign({
      sub: user.id,
      email: user.email
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName
      },
      merchant: {
        id: merchant.id,
        businessName: merchant.businessName,
        kaspaAddress: merchant.kaspaAddress
      }
    };
  });

  app.post("/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const { email, password } = parsed.data;

    const user = await app.prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return reply.unauthorized("Invalid credentials");
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return reply.unauthorized("Invalid credentials");
    }

    const token = await reply.jwtSign({
      sub: user.id,
      email: user.email
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName
      }
    };
  });

  app.get("/me", { preHandler: [app.authenticate] }, async (request: any) => {
    const userId = request.user.sub;

    const user = await app.prisma.user.findUnique({
      where: { id: userId },
      include: { merchant: true }
    });

    return { user };
  });
};

export default authRoutes;
