import pino from "pino";
import { config } from "../config";

const requestSerializer = (req: pino.SerializedRequest): Record<string, unknown> => ({
  id: req.id,
  method: req.method,
  url: req.url,
  remoteAddress: req.remoteAddress,
  remotePort: req.remotePort
});

const responseSerializer = (res: pino.SerializedResponse): Record<string, unknown> => ({
  statusCode: res.statusCode
});

const errorSerializer = (err: Error): Record<string, unknown> => ({
  type: err.name,
  message: err.message,
  ...(config.NODE_ENV === "development" ? { stack: err.stack } : {})
});

export const loggerSerializers: pino.LoggerOptions["serializers"] = {
  req: requestSerializer,
  res: responseSerializer,
  err: errorSerializer
};
