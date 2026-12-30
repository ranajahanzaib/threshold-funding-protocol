import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Status } from "../components/Status";
afterEach(cleanup);
describe("pool status", () => {
  it.each([
    [0, "Funding"],
    [1, "Funded"],
    [2, "Expired"],
    [3, "Released"],
    [9, "Unknown"],
  ])("renders state %i", (state, label) => {
    render(<Status state={state as number} />);
    expect(screen.getByText(label as string)).toBeInTheDocument();
  });
});
