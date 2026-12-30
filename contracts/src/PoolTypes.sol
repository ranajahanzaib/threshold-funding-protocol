// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {PoolState} from "./PoolState.sol";

struct PoolConfig {
    address beneficiary;
    address asset;
    uint256 target;
    uint256 deadline;
    string metadataURI;
    bytes32 metadataHash;
}

struct PoolSummary {
    address creator;
    address beneficiary;
    address asset;
    uint256 target;
    uint256 deadline;
    uint256 createdAt;
    uint256 accepted;
    uint256 refunded;
    uint256 released;
    uint256 fundedAt;
    uint256 releasedAt;
    string metadataURI;
    bytes32 metadataHash;
    PoolState state;
}
