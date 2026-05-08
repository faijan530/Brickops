import { app } from "./app";
import { config } from "./core/config";
import { logger } from "./core/logger/pino";

app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, "BrickOps backend started");
});