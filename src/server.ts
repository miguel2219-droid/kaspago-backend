import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import sensible from "@fastify/sensible";
import dotenv from "dotenv";

import prismaPlugin from "./plugins/prisma";
import authRoutes from "./routes/auth";
import merchantRoutes from "./routes/merchant";
import placeRoutes from "./routes/place";
import paymentRoutes from "./routes/payment";

dotenv.config();

const app = Fastify({
  logger: true
});

app.register(cors, {
  origin: true
});

app.register(sensible);
app.register(jwt, {
  secret: process.env.JWT_SECRET as string
});

app.register(prismaPlugin);

app.decorate("authenticate", async function (request: any, reply: any) {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.unauthorized("Invalid or missing token");
  }
});

app.get("/health", async () => {
  return { ok: true, service: "kaspago-api" };
});

app.register(authRoutes, { prefix: "/auth" });
app.register(merchantRoutes, { prefix: "/merchants" });
app.register(placeRoutes, { prefix: "/places" });
app.register(paymentRoutes, { prefix: "/payments" });

const start = async () => {
  try {
    await app.listen({
      port: Number(process.env.PORT || 4000),
      host: process.env.HOST || "0.0.0.0"
    });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
