// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {Script} from "forge-std/Script.sol";
import {AssurancePoolFactory} from "../src/AssurancePoolFactory.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

contract DeployTestnet is Script {
    function run() external returns (AssurancePoolFactory factory) {
        require(block.chainid == 11155111 || block.chainid == 84532, "Unsupported chain");
        uint256 key = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(key);
        // Freely mintable and explicitly test-only.
        MockUSDC token = new MockUSDC();
        address[] memory assets = new address[](1);
        assets[0] = address(token);
        factory = new AssurancePoolFactory(assets);
        vm.stopBroadcast();
    }
}
