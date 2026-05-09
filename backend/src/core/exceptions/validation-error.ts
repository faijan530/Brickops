import { AppError } from "./app-error";

export class ValidationError extends AppError {
  constructor(message = "Validation failed", field?: string, userMessage?: string) {
    super(message, 422, "VALIDATION_ERROR", { field, userMessage: userMessage ?? message });
  }
}
