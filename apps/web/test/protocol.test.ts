import { describe, expect, it } from "vitest";
import {
  amount,
  short,
  states,
  zero,
} from "../../../packages/protocol-sdk/src";
describe("protocol presentation", () => {
  it("formats native and six-decimal amounts separately", () => {
    expect(amount(1250000000000000000n)).toBe("1.25");
    expect(amount(1250000n, "0x1111111111111111111111111111111111111111")).toBe(
      "1.25",
    );
    expect(amount(0n, zero)).toBe("0");
  });
  it("keeps the contract state ordering", () =>
    expect(states).toEqual(["Funding", "Funded", "Expired", "Released"]));
  it("abbreviates addresses", () =>
    expect(short("0x1234567890123456789012345678901234567890")).toBe(
      "0x1234…7890",
    ));
});
