import { parseAbi } from "viem";

export const factoryAbi = parseAbi([
  "function poolCount() view returns (uint256)",
  "function getPools(uint256 offset,uint256 limit) view returns (address[])",
  "function supportedAsset(address) view returns (bool)",
  "function createPool((address beneficiary,address asset,uint256 target,uint256 deadline,string metadataURI,bytes32 metadataHash) config) returns (address)",
  "event PoolCreated(address indexed pool,address indexed creator,address indexed beneficiary,address asset,uint256 target,uint256 deadline)",
]);
export const poolAbi = parseAbi([
  "function getPoolSummary() view returns ((address creator,address beneficiary,address asset,uint256 target,uint256 deadline,uint256 createdAt,uint256 accepted,uint256 refunded,uint256 released,uint256 fundedAt,uint256 releasedAt,string metadataURI,bytes32 metadataHash,uint8 state))",
  "function contribute(uint256 amount) payable",
  "function release()",
  "function claimRefund()",
  "function contributionOf(address) view returns (uint256)",
  "event Contributed(address indexed contributor,uint256 amount)",
  "event TargetReached(uint256 timestamp)",
  "event FundsReleased(address indexed beneficiary,uint256 amount)",
  "event RefundClaimed(address indexed contributor,uint256 amount)",
]);

export const tokenAbi = parseAbi([
  "function allowance(address owner,address spender) view returns (uint256)",
  "function approve(address spender,uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);
