import type { Address, Hash } from "viem";

export type Summary = {
  creator: Address;
  beneficiary: Address;
  asset: Address;
  target: bigint;
  deadline: bigint;
  createdAt: bigint;
  accepted: bigint;
  refunded: bigint;
  released: bigint;
  fundedAt: bigint;
  releasedAt: bigint;
  metadataURI: string;
  metadataHash: Hash;
  state: number;
};
export type Pool = Summary & {
  address: Address;
  chainId: number;
  name: string;
  description: string;
  proposal?: string;
  category: string;
  fictional?: boolean;
  budget?: string;
  deliverables?: string;
  milestones?: string;
  links?: string;
  cover?: string;
  location?: string;
  schedule?: string;
  beneficiaryDetails?: string;
};

export type ActivityRecord = {
  pool: Address;
  kind: string;
  account?: Address;
  amount?: bigint;
  block: bigint;
  timestamp?: bigint;
  hash: Hash;
  index: number;
};

export const zero = "0x0000000000000000000000000000000000000000" as Address;
