// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {PoolSummary} from "./PoolTypes.sol";
import {PoolState} from "./PoolState.sol";

interface IAssurancePool {
    event Contributed(address indexed contributor, uint256 amount);
    event TargetReached(uint256 timestamp);
    event FundsReleased(address indexed beneficiary, uint256 amount);
    event RefundClaimed(address indexed contributor, uint256 amount);
    function contribute(uint256 amount) external payable;
    function release() external;
    function claimRefund() external;
    function getPoolState() external view returns (PoolState);
    function getPoolSummary() external view returns (PoolSummary memory);
    function contributionOf(address account) external view returns (uint256);
    function refundableAmount(address account) external view returns (uint256);
    function remainingToTarget() external view returns (uint256);
    function isSuccessful() external view returns (bool);
    function isRefundAvailable(address account) external view returns (bool);
}
