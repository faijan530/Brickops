import { AppError } from "../../../core/exceptions/app-error";
import { config } from "../../../core/config";

function credentials() {
  const live = config.RAZORPAY_MODE === "live";
  const keyId = live ? config.RAZORPAY_KEY_ID_LIVE : config.RAZORPAY_KEY_ID_TEST;
  const keySecret = live ? config.RAZORPAY_KEY_SECRET_LIVE : config.RAZORPAY_KEY_SECRET_TEST;
  if (!keyId || !keySecret) {
    throw new AppError("Paid subscription changes are temporarily unavailable", 503, "BILLING_PROVIDER_NOT_CONFIGURED", {
      userMessage: "Secure subscription management is not configured yet. Please try again later."
    });
  }
  return { keyId, keySecret };
}

export class RazorpaySubscriptionChangeProvider {
  async cancelScheduledUpdate(providerSubscriptionId: string) {
    const { keyId, keySecret } = credentials();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(`${config.RAZORPAY_API_BASE}/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}/cancel_scheduled_changes`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
          "Content-Type": "application/json"
        },
        signal: controller.signal
      });
      const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        throw new AppError("Razorpay scheduled update cancellation failed", 502, "BILLING_PROVIDER_ERROR", {
          userMessage: "We could not withdraw the scheduled plan change right now. Your current plan has not been changed. Please try again."
        });
      }
      return {
        id: String(payload.id ?? providerSubscriptionId),
        status: String(payload.status ?? "unknown"),
        hasScheduledChanges: Boolean(payload.has_scheduled_changes)
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("Razorpay scheduled update cancellation failed", 502, "BILLING_PROVIDER_ERROR", {
        userMessage: "We could not withdraw the scheduled plan change right now. Your current plan has not been changed. Please try again."
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
