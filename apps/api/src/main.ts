import "dotenv/config";
import { buildApp, parseEnv } from "./app.js";

const env = parseEnv(process.env);
const app = await buildApp(env);
await app.listen({ port: env.PORT, host: "0.0.0.0" });
