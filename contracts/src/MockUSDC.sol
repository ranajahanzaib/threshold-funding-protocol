// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Test-only freely mintable token. Unaffiliated with USDC.
contract MockUSDC is ERC20 {
    constructor() ERC20("Mock USDC - Test Only", "mUSDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
