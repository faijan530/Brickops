import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { SettlementSummaryCard } from "./SettlementSummaryCard";

describe("SettlementSummaryCard", () => {
  it("renders Purchase mode breakdown correctly with Advance Applied", () => {
    render(
      <SettlementSummaryCard
        totalAmount={576000}
        advanceApplied={142500}
        paidOrReceivedNow={0}
        remainingDue={433500}
        mode="PURCHASE"
      />
    );

    expect(screen.getByText("Settlement Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Advance Applied")).toBeInTheDocument();
    expect(screen.getByText("Settled from Vendor Advance")).toBeInTheDocument();
    expect(screen.getByText("Vendor Due")).toBeInTheDocument();
  });

  it("renders Sale mode breakdown correctly", () => {
    render(
      <SettlementSummaryCard
        totalAmount={100000}
        advanceApplied={100000}
        paidOrReceivedNow={0}
        remainingDue={0}
        mode="SALE"
      />
    );

    expect(screen.getByText("Settlement Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Settled from Customer Advance")).toBeInTheDocument();
    expect(screen.getByText("Customer Due")).toBeInTheDocument();
  });
});
