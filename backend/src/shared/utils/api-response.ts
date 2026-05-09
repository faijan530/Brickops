import { Response } from "express";
import { AppError } from "../../core/exceptions/app-error";

export const successResponse = <T>(res: Response, message: string, data: T, statusCode = 200): void => {
  res.status(statusCode).json({ success: true, message, data });
};

export const errorResponse = (res: Response, error: AppError): void => {
  res.status(error.statusCode).json({
    success: false,
    message: error.userMessage,
    errorCode: error.code,
    error: {
      code: error.code,
      message: error.message,
      userMessage: error.userMessage,
      field: error.field,
      statusCode: error.statusCode
    }
  });
};
