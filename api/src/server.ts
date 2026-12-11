import { buildApp } from "./app.js";

const port = Number(process.env.PORT ?? 3100);
buildApp()
  .listen({ port, host: process.env.HOST ?? "0.0.0.0" })
  .then(() => console.log(`API em http://localhost:${port}`));
