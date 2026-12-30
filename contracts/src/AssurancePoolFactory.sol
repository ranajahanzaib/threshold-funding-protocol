// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {AssurancePool} from "./AssurancePool.sol";
import {IAssurancePoolFactory} from "./IAssurancePoolFactory.sol";
import {PoolConfig} from "./PoolTypes.sol";
import {UnsupportedAsset, InvalidPage, InvalidConfig} from "./PoolErrors.sol";

/// @notice Permissionless factory with a fixed, deployment-time asset allowlist.
contract AssurancePoolFactory is IAssurancePoolFactory {
    mapping(address => bool) public supportedAsset;
    address[] private pools;

    constructor(address[] memory tokens) {
        supportedAsset[address(0)] = true;
        for (uint256 i; i < tokens.length; ++i) {
            if (tokens[i].code.length == 0) revert InvalidConfig();
            supportedAsset[tokens[i]] = true;
        }
    }

    function createPool(PoolConfig calldata config) external returns (address pool) {
        if (!supportedAsset[config.asset]) revert UnsupportedAsset();
        pool = address(new AssurancePool(msg.sender, config));
        pools.push(pool);
        emit PoolCreated(pool, msg.sender, config.beneficiary, config.asset, config.target, config.deadline);
    }

    function poolCount() external view returns (uint256) {
        return pools.length;
    }

    function getPools(uint256 offset, uint256 limit) external view returns (address[] memory result) {
        if (limit > 100 || offset > pools.length) revert InvalidPage();
        uint256 count = pools.length - offset;
        if (count > limit) count = limit;
        result = new address[](count);
        for (uint256 i; i < count; ++i) result[i] = pools[offset + i];
    }
}
