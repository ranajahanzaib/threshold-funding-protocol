import { describe, expect, it } from "vitest";
import { amount, zero } from "../../../packages/protocol-sdk/src";
import { assetFor, assetsFor, parseAssetUnits } from "../lib/assets";

describe("reviewed assets", () => {
  it("uses exact base units and rejects excess precision", () => {
    expect(parseAssetUnits("1.234567", 6)).toBe(1234567n);
    expect(() => parseAssetUnits("1.2345678", 6)).toThrow();
    expect(() => parseAssetUnits("-1", 18)).toThrow();
    expect(() => parseAssetUnits("1e3", 18)).toThrow();
  });
  it("formats different token decimals without floating point conversion", () => {
    expect(amount(123456789012345678901234567890n, zero, 6)).toBe(
      "123,456,789,012,345,678,901,234.5679",
    );
    expect(amount(1n)).toBe("<0.0001");
  });
  it("only lists configured assets", () => {
    expect(assetsFor(31337)[0].address).toBe(zero);
    expect(
      assetFor(999, "0x1111111111111111111111111111111111111111"),
    ).toBeUndefined();
  });
});
