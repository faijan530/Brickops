import { AppError } from "./app-error";

export class AuthError extends AppError {
  constructor(message = "Unauthorized", code = "AUTH_UNAUTHORIZED", userMessage = "Your session has expired. Please log in again.") {
    super(message, 401, code, { userMessage });
  }
}
