import { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { REQUEST_ID_HEADER, TRACE_ID_HEADER, SPAN_ID_HEADER, runWithRequestContext } from "../logger";

export const correlationIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const incomingRequestId = req.header(REQUEST_ID_HEADER);
  const incomingTraceId = req.header(TRACE_ID_HEADER);
  const incomingSpanId = req.header(SPAN_ID_HEADER);
  const requestId = incomingRequestId && incomingRequestId.trim().length > 0 ? incomingRequestId : randomUUID();
  const traceId = incomingTraceId && incomingTraceId.trim().length > 0 ? incomingTraceId : requestId;
  const spanId = incomingSpanId && incomingSpanId.trim().length > 0 ? incomingSpanId : randomUUID().slice(0, 16);

  res.setHeader(REQUEST_ID_HEADER, requestId);
  res.setHeader(TRACE_ID_HEADER, traceId);
  res.setHeader(SPAN_ID_HEADER, spanId);

  runWithRequestContext({ requestId, traceId, spanId }, () => next());
};
