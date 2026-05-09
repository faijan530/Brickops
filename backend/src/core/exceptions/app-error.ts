export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly userMessage: string;
  public readonly isOperational: boolean;
  public readonly field?: string;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    options?: {
      userMessage?: string;
      isOperational?: boolean;
      field?: string;
    }
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.userMessage = options?.userMessage ?? message;
    this.isOperational = options?.isOperational ?? true;
    this.field = options?.field;
  }
}
