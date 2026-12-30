// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {PoolConfig} from "./PoolTypes.sol";

interface IAssurancePoolFactory {
    event PoolCreated(
        address indexed pool,
        address indexed creator,
        address indexed beneficiary,
        address asset,
        uint256 target,
        uint256 deadline
    );
    function createPool(PoolConfig calldata config) external returns (address);
    function poolCount() external view returns (uint256);
    function getPools(uint256 offset, uint256 limit) external view returns (address[] memory);
    function supportedAsset(address asset) external view returns (bool);
}
