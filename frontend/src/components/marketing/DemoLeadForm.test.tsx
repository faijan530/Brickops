import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  submitPublicLead: vi.fn(),
  readMarketingAttribution: vi.fn(() => ({ intent: undefined as string | undefined, utmSource: "test-source" as string | undefined }))
}));

vi.mock("@/modules/marketing/public-api", () => ({
  submitPublicLead: mocks.submitPublicLead,
  readMarketingAttribution: mocks.readMarketingAttribution
}));

import { DemoLeadForm } from "./DemoLeadForm";

describe("P2A-03 DemoLeadForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readMarketingAttribution.mockReturnValue({ intent: undefined, utmSource: "test-source" });
    window.history.replaceState({}, "", "/book-demo?utm_source=test-source");
  });

  it("submits minimal contact data with attribution and shows a generic success confirmation", async () => {
    mocks.submitPublicLead.mockResolvedValue({ enquiryId: "11111111-1111-4111-8111-111111111111", status: "NEW", submittedAt: new Date().toISOString() });
    const user = userEvent.setup();
    render(<DemoLeadForm />);

    await user.type(screen.getByLabelText(/Your name/i), "Factory Owner");
    await user.type(screen.getByLabelText(/Mobile number/i), "9876543210");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /Request Free Demo/i }));

    await waitFor(() => expect(mocks.submitPublicLead).toHaveBeenCalledTimes(1));
    expect(mocks.submitPublicLead).toHaveBeenCalledWith(expect.objectContaining({ name: "Factory Owner", mobile: "9876543210", consent: true, utmSource: "test-source" }), "/book-demo");
    expect(await screen.findByText(/Demo request received/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start FREE Plan/i })).toHaveAttribute("href", "/register?plan=FREE&cycle=MONTHLY");
    expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument();
  });

  it("passes enterprise intent through the public lead payload", async () => {
    mocks.readMarketingAttribution.mockReturnValue({ intent: "enterprise", utmSource: undefined });
    mocks.submitPublicLead.mockResolvedValue({ enquiryId: "22222222-2222-4222-8222-222222222222", status: "NEW", submittedAt: new Date().toISOString() });
    window.history.replaceState({}, "", "/contact?intent=enterprise");
    const user = userEvent.setup();
    render(<DemoLeadForm compact />);

    await user.type(screen.getByLabelText(/Your name/i), "Enterprise Owner");
    await user.type(screen.getByLabelText(/Mobile number/i), "9876543210");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /Request Free Demo/i }));

    await waitFor(() => expect(mocks.submitPublicLead).toHaveBeenCalledTimes(1));
    expect(mocks.submitPublicLead).toHaveBeenCalledWith(expect.objectContaining({ intent: "enterprise" }), "/contact");
  });

  it("fails closed in the UI when contact consent is not confirmed", () => {
    render(<DemoLeadForm />);
    fireEvent.submit(screen.getByRole("button", { name: /Request Free Demo/i }).closest("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent(/confirm that we may contact you/i);
    expect(mocks.submitPublicLead).not.toHaveBeenCalled();
  });
});
