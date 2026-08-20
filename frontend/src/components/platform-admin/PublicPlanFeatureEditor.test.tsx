import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn()
}));

vi.mock("@/modules/platform-admin/plan-public-features-api", () => ({
  getSaasPlanPublicFeatures: mocks.get,
  setSaasPlanPublicFeatures: mocks.set
}));

import { PublicPlanFeatureEditor } from "./PublicPlanFeatureEditor";

describe("PublicPlanFeatureEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({ planId: "plan-1", features: ["Production", "Stock"] });
    mocks.set.mockImplementation(async (planId: string, features: string[]) => ({ planId, features }));
  });

  it("loads ordered public features and saves admin-entered labels without inferred items", async () => {
    const user = userEvent.setup();
    render(<PublicPlanFeatureEditor planId="plan-1" />);

    const textarea = await screen.findByRole("textbox", { name: /feature list/i });
    expect(textarea).toHaveValue("Production\nStock");

    await user.clear(textarea);
    await user.type(textarea, "Daily production{enter}Customer ledger{enter}Daily production");
    await user.click(screen.getByRole("button", { name: /save public features/i }));

    expect(mocks.set).toHaveBeenCalledWith(
      "plan-1",
      ["Daily production", "Customer ledger"],
      "Updated public website feature list"
    );
    expect(await screen.findByText(/public website feature list saved/i)).toBeInTheDocument();
  });
});
