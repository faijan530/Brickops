import { errorMapper } from "./errorMapper";

export const getErrorMessage = (error: unknown, fallback = "Something went wrong. Please try again.") => {
  const mapped = errorMapper(error);
  return mapped.userMessage || fallback;
};
