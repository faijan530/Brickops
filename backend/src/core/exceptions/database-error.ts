import { AppError } from "./app-error";

export class DatabaseError extends AppError {
  constructor(message = "Database operation failed", code = "DATABASE_ERROR", userMessage = "Service is temporarily unavailable. Please try again.") {
    super(message, 503, code, { userMessage });
  }
}
