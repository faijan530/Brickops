import { AppError } from "./app-error";

export class ConflictError extends AppError {
  constructor(message = "Conflict", code = "RESOURCE_CONFLICT", userMessage = "This record already exists.", field?: string) {
    super(message, 409, code, { userMessage, field });
  }
}
