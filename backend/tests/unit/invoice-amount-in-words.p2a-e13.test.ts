import { amountToIndianCurrencyWords } from "../../src/modules/invoice/service/amount-in-words";

describe("P2A-E13 invoice amount in words", () => {
  it.each([
    ["0", "Zero Rupees Only"],
    ["1", "One Rupee Only"],
    ["19", "Nineteen Rupees Only"],
    ["20", "Twenty Rupees Only"],
    ["99", "Ninety Nine Rupees Only"],
    ["100", "One Hundred Rupees Only"],
    ["999", "Nine Hundred Ninety Nine Rupees Only"],
    ["1000", "One Thousand Rupees Only"],
    ["100000", "One Lakh Rupees Only"],
    ["10000000", "One Crore Rupees Only"],
    ["58900", "Fifty Eight Thousand Nine Hundred Rupees Only"],
    ["12345678", "One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Rupees Only"],
    ["56000.50", "Fifty Six Thousand Rupees and Fifty Paise Only"],
    ["1.01", "One Rupee and One Paise Only"]
  ])("formats %s using the Indian numbering system", (input, expected) => {
    expect(amountToIndianCurrencyWords(input)).toBe(expected);
  });

  it("does not use floating point for large persisted amounts", () => {
    expect(amountToIndianCurrencyWords("999999999.99")).toBe(
      "Ninety Nine Crore Ninety Nine Lakh Ninety Nine Thousand Nine Hundred Ninety Nine Rupees and Ninety Nine Paise Only"
    );
  });

  it("rejects malformed values instead of guessing", () => {
    expect(() => amountToIndianCurrencyWords("₹1,000")).toThrow("Invalid monetary amount");
  });
});
