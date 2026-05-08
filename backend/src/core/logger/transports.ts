import pino from "pino";
import { config } from "../config";

export const buildLoggerTransport = (): pino.TransportSingleOptions | pino.TransportMultiOptions | undefined => {
  if (config.NODE_ENV === "development") {
    return {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        singleLine: true
      }
    };
  }

  if (config.NODE_ENV === "production") {
    return {
      targets: [
        { target: "pino/file", options: { destination: 1 } },
        {
          target: "pino/file",
          options: {
            destination: "logs/app.log",
            mkdir: true
          }
        }
      ]
    };
  }

  return undefined;
};