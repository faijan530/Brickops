import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import type { PaymentProvider } from "./payment-provider";
import { RazorpayPaymentProvider } from "./razorpay-payment.provider";
import { StubPaymentProvider } from "./stub-payment.provider";

let stubProvider: StubPaymentProvider | null = null;

export function getBillingProvider(): PaymentProvider {
  if (config.BILLING_PROVIDER === "razorpay") return new RazorpayPaymentProvider();
  if (config.NODE_ENV === "production") {
    throw new AppError("Production billing provider is not configured", 503, "BILLING_PROVIDER_NOT_CONFIGURED", {
      userMessage: "Secure payment is temporarily unavailable."
    });
  }
  stubProvider ??= new StubPaymentProvider();
  return stubProvider;
}
