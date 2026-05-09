import { AppError } from "./app-error";

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden", userMessage = "You do not have permission to perform this action.") {
    super(message, 403, "AUTH_FORBIDDEN", { userMessage });
  }
}
