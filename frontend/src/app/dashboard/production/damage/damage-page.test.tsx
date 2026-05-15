import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DamageEntryPage from "./page";

const pushMock = vi.fn();
const queueDamageMock = vi.fn();

const state = {
  queueDamage: queueDamageMock,
  damageQueue: [
    { meta: { state: "pending" } },
    { meta: { state: "syncing" } },
    { meta: { state: "failed" } }
  ],
  syncHealth: "Failing",
  lastSyncAt: new Date().toISOString()
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock })
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: () => ({ data: [{ id: "plant-1", name: "Plant 1" }] })
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useBricks: () => ({ data: [{ id: "brick-1", name: "Classic", sizeLabel: "4x8", status: "ACTIVE" }] })
}));

vi.mock("@/modules/production/store", () => ({
  useProductionStore: (selector: any) => selector(state)
}));

describe("DamageEntryPage", () => {
  beforeEach(() => {
    queueDamageMock.mockReset();
    pushMock.mockReset();
  });

  it("enforces notes when OTHER reason is selected", async () => {
    render(<DamageEntryPage />);

    fireEvent.change(screen.getByLabelText(/Plant/i), { target: { value: "plant-1" } });
    fireEvent.change(screen.getByLabelText(/Brick Size/i), { target: { value: "brick-1" } });
    fireEvent.change(screen.getByLabelText(/Quantity Damaged/i), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText(/^Reason/i), { target: { value: "OTHER" } });

    fireEvent.click(screen.getByRole("button", { name: /save damage entry/i }));
    expect(await screen.findByText(/notes are required when reason is other/i)).toBeInTheDocument();
    expect(queueDamageMock).not.toHaveBeenCalled();
  });

  it("shows submit loading and prevents duplicate submit taps", async () => {
    render(<DamageEntryPage />);

    const combos = screen.getAllByRole("combobox");
    fireEvent.change(combos[0], { target: { value: "plant-1" } });
    fireEvent.change(combos[1], { target: { value: "brick-1" } });
    fireEvent.change(screen.getByLabelText(/Quantity Damaged/i), { target: { value: "5" } });
    fireEvent.change(combos[2], { target: { value: "RAIN_DAMAGE" } });

    const submit = screen.getByRole("button", { name: /save damage entry/i });
    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => expect(queueDamageMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/damage entry queued for sync/i)).toBeInTheDocument();
  });

  it("shows offline banner and queue status visibility", () => {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: false });
    render(<DamageEntryPage />);
    expect(screen.getByText(/offline mode enabled/i)).toBeInTheDocument();
    expect(screen.getByText(/Queued:/i)).toBeInTheDocument();
    expect(screen.getByText(/Syncing:/i)).toBeInTheDocument();
    expect(screen.getByText(/Failed:/i)).toBeInTheDocument();
    expect(screen.getByText(/sync health:/i)).toBeInTheDocument();
  });
});
