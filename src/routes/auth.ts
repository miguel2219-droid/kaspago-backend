import { FastifyPluginAsync } from "fastify";
import bcrypt from "bcrypt";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(2)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/register", async (request, reply) => {
  const { displayName, email, password, businessName, kaspaAddress } = request.body as any;

  if (!displayName || !email || !password || !businessName || !kaspaAddress) {
    return reply.badRequest("Missing required fields");
  }

  const existingUser = await app.prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    return reply.badRequest("User already exists");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await app.prisma.user.create({
    data: {
      displayName,
      email,
      passwordHash,
      role: "MERCHANT"
    }
  });

  const merchant = await app.prisma.merchant.create({
    data: {
      businessName,
      kaspaAddress,
      userId: user.id
    }
  });

  const token = await reply.jwtSign({
    sub: user.id,
    email: user.email,
    role: user.role
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      merchant
    }
  };
});

  app.post("/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ errors: parsed.error.flatten() });
    }

    const { email, password } = parsed.data;

    const user = await app.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.unauthorized("Invalid credentials");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.unauthorized("Invalid credentials");
    }

    const token = await reply.jwtSign({
      sub: user.id,
      email: user.email,
      role: user.role
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role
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
