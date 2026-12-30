// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IAssurancePool} from "./IAssurancePool.sol";
import {PoolConfig, PoolSummary} from "./PoolTypes.sol";
import {PoolState} from "./PoolState.sol";
import {InvalidConfig, InvalidContribution, WrongState, TransferMismatch, NativeTransferFailed} from "./PoolErrors.sol";

/// @notice Isolated, immutable threshold custody. Only accounted deposits settle.
contract AssurancePool is IAssurancePool, ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public immutable creator;
    address public immutable beneficiary;
    address public immutable asset;
    uint256 public immutable target;
    uint256 public immutable deadline;
    uint256 public immutable createdAt;
    bytes32 public immutable metadataHash;
    string public metadataURI;
    uint256 public accepted;
    uint256 public refunded;
    uint256 public released;
    uint256 public fundedAt;
    uint256 public releasedAt;
    mapping(address => uint256) private balances;

    constructor(address creator_, PoolConfig memory config) {
        if (
            creator_ == address(0) || config.beneficiary == address(0) || config.beneficiary == address(this)
                || config.target == 0 || config.deadline <= block.timestamp || bytes(config.metadataURI).length == 0
                || config.metadataHash == bytes32(0)
        ) revert InvalidConfig();
        creator = creator_;
        beneficiary = config.beneficiary;
        asset = config.asset;
        target = config.target;
        deadline = config.deadline;
        createdAt = block.timestamp;
        metadataHash = config.metadataHash;
        metadataURI = config.metadataURI;
    }

    function getPoolState() public view returns (PoolState) {
        if (released != 0) return PoolState.Released;
        if (accepted == target) return PoolState.Funded;
        if (block.timestamp >= deadline) return PoolState.Expired;
        return PoolState.Funding;
    }

    function contribute(uint256 amount) external payable nonReentrant {
        if (getPoolState() != PoolState.Funding) revert WrongState();
        if (amount == 0 || amount > target - accepted) revert InvalidContribution();
        if (asset == address(0)) {
            if (msg.value != amount) revert InvalidContribution();
        } else {
            if (msg.value != 0) revert InvalidContribution();
            IERC20 token = IERC20(asset);
            uint256 beforeBalance = token.balanceOf(address(this));
            token.safeTransferFrom(msg.sender, address(this), amount);
            if (token.balanceOf(address(this)) - beforeBalance != amount) revert TransferMismatch();
        }
        balances[msg.sender] += amount;
        accepted += amount;
        emit Contributed(msg.sender, amount);
        if (accepted == target) {
            fundedAt = block.timestamp;
            emit TargetReached(block.timestamp);
        }
    }

    /// @notice Anyone may trigger payment to the fixed beneficiary.
    function release() external nonReentrant {
        if (getPoolState() != PoolState.Funded) revert WrongState();
        released = accepted;
        releasedAt = block.timestamp;
        _pay(beneficiary, released);
        emit FundsReleased(beneficiary, released);
    }

    function claimRefund() external nonReentrant {
        if (getPoolState() != PoolState.Expired) revert WrongState();
        uint256 amount = balances[msg.sender];
        if (amount == 0) revert InvalidContribution();
        balances[msg.sender] = 0;
        refunded += amount;
        _pay(msg.sender, amount);
        emit RefundClaimed(msg.sender, amount);
    }

    function _pay(address recipient, uint256 amount) private {
        if (asset == address(0)) {
            (bool ok,) = payable(recipient).call{value: amount}("");
            if (!ok) revert NativeTransferFailed();
        } else {
            IERC20(asset).safeTransfer(recipient, amount);
        }
    }

    function contributionOf(address account) external view returns (uint256) {
        return balances[account];
    }

    function refundableAmount(address account) public view returns (uint256) {
        return getPoolState() == PoolState.Expired ? balances[account] : 0;
    }

    function remainingToTarget() external view returns (uint256) {
        return target - accepted;
    }

    function isSuccessful() external view returns (bool) {
        return accepted == target;
    }

    function isRefundAvailable(address account) external view returns (bool) {
        return refundableAmount(account) != 0;
    }

    function getPoolSummary() external view returns (PoolSummary memory) {
        return PoolSummary(
            creator,
            beneficiary,
            asset,
            target,
            deadline,
            createdAt,
            accepted,
            refunded,
            released,
            fundedAt,
            releasedAt,
            metadataURI,
            metadataHash,
            getPoolState()
        );
    }
}
