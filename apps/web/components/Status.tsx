import { states } from "../../../packages/protocol-sdk/src";
export function Status({ state }: { state: number }) {
  return (
    <span className={"status s" + state}>
      <i aria-hidden="true" />
      {states[state] ?? "Unknown"}
    </span>
  );
}
