import { AppError } from "./app-error";

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", code = "RESOURCE_NOT_FOUND", userMessage = "The requested resource was not found.") {
    super(message, 404, code, { userMessage });
  }
}
