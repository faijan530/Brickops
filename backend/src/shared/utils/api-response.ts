import { Response } from "express";

export const successResponse = <T>(res: Response, message: string, data: T, statusCode = 200): void => {
  res.status(statusCode).json({ success: true, message, data });
};

export const errorResponse = (res: Response, message: string, errorCode: string, statusCode = 400): void => {
  res.status(statusCode).json({ success: false, message, errorCode });
};