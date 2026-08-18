import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MarketingHeader } from "./MarketingHeader";
import type { MarketingNavGroup } from "@/modules/marketing/types";

const navigation: MarketingNavGroup[] = [
  { label: "Features", href: "/features" },
  { label: "Product", items: [{ label: "Production", href: "/features/production-management" }] }
];

describe("MarketingHeader mobile dialog", () => {
  it("does not leave closed-menu controls mounted and restores focus after Escape", async () => {
    const user = userEvent.setup();
    render(<MarketingHeader navigation={navigation} demoHref="/book-demo" loginHref="/login" />);

    const trigger = screen.getByRole("button", { name: /open menu/i });
    expect(screen.queryByRole("dialog", { name: /marketing menu/i })).not.toBeInTheDocument();

    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: /marketing menu/i });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /^close menu$/i })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /marketing menu/i })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps reverse tab navigation inside the open dialog and wraps from the first control", async () => {
    const user = userEvent.setup();
    render(<MarketingHeader navigation={navigation} demoHref="/book-demo" loginHref="/login" />);

    await user.click(screen.getByRole("button", { name: /open menu/i }));
    const dialog = screen.getByRole("dialog", { name: /marketing menu/i });
    const close = within(dialog).getByRole("button", { name: /^close menu$/i });
    const brand = within(dialog).getByRole("link", { name: /^brick\s*ops$/i });
    const login = within(dialog).getByRole("link", { name: /customer login/i });
    expect(close).toHaveFocus();

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(brand).toHaveFocus();

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(login).toHaveFocus();
  });
});
