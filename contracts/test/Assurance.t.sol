// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;
import {AssurancePool} from "../src/AssurancePool.sol";
import {AssurancePoolFactory} from "../src/AssurancePoolFactory.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {PoolConfig} from "../src/PoolTypes.sol";
import {PoolState} from "../src/PoolState.sol";

interface Vm {
    function deal(address, uint256) external;
    function warp(uint256) external;
    function prank(address) external;
    function expectRevert() external;
    function targetContract(address) external;
}

contract RejectEther {
    receive() external payable {
        revert();
    }
}

contract AssuranceTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    AssurancePoolFactory factory;
    MockUSDC token;
    address constant ALICE = address(0xA11CE);
    address constant BOB = address(0xB0B);

    function setUp() public {
        token = new MockUSDC();
        address[] memory assets = new address[](1);
        assets[0] = address(token);
        factory = new AssurancePoolFactory(assets);
        vm.deal(ALICE, 100 ether);
        vm.deal(BOB, 100 ether);
    }

    function config(address asset, address beneficiary) internal view returns (PoolConfig memory) {
        return PoolConfig(beneficiary, asset, 10 ether, block.timestamp + 100, "data:test", bytes32(uint256(1)));
    }

    function testSuccessAndIsolation() public {
        AssurancePool a = AssurancePool(factory.createPool(config(address(0), BOB)));
        AssurancePool b = AssurancePool(factory.createPool(config(address(0), ALICE)));
        vm.prank(ALICE);
        a.contribute{value: 10 ether}(10 ether);
        require(a.getPoolState() == PoolState.Funded && b.accepted() == 0);
        vm.expectRevert();
        a.contribute(1);
        uint256 beforeBalance = BOB.balance;
        a.release();
        require(BOB.balance == beforeBalance + 10 ether && a.released() == 10 ether);
        vm.expectRevert();
        a.release();
        vm.expectRevert();
        a.claimRefund();
    }

    function testDeadlineRefundAndDonation() public {
        AssurancePool p = AssurancePool(factory.createPool(config(address(0), BOB)));
        vm.prank(ALICE);
        p.contribute{value: 3 ether}(3 ether);
        (bool ok,) = address(p).call{value: 7 ether}("");
        require(!ok);
        vm.deal(address(p), 10 ether);
        require(!p.isSuccessful());
        vm.warp(p.deadline());
        vm.expectRevert();
        vm.prank(BOB);
        p.contribute{value: 1}(1);
        vm.expectRevert();
        p.release();
        vm.prank(ALICE);
        p.claimRefund();
        require(p.refunded() == 3 ether && address(p).balance == 7 ether);
        vm.expectRevert();
        vm.prank(ALICE);
        p.claimRefund();
    }

    function testToken() public {
        AssurancePool p = AssurancePool(factory.createPool(config(address(token), BOB)));
        token.mint(ALICE, 10 ether);
        vm.prank(ALICE);
        token.approve(address(p), 10 ether);
        vm.prank(ALICE);
        p.contribute(10 ether);
        p.release();
        require(token.balanceOf(BOB) == 10 ether);
    }

    function testRejectingBeneficiary() public {
        RejectEther receiver = new RejectEther();
        AssurancePool p = AssurancePool(factory.createPool(config(address(0), address(receiver))));
        vm.prank(ALICE);
        p.contribute{value: 10 ether}(10 ether);
        vm.expectRevert();
        p.release();
        require(p.released() == 0 && p.getPoolState() == PoolState.Funded);
    }

    function testFuzzCap(uint256 n) public {
        AssurancePool p = AssurancePool(factory.createPool(config(address(0), BOB)));
        n = 1 + n % (10 ether);
        vm.prank(ALICE);
        p.contribute{value: n}(n);
        require(p.accepted() == n && p.remainingToTarget() == 10 ether - n);
        vm.expectRevert();
        vm.prank(BOB);
        p.contribute{value: 11 ether}(11 ether);
    }
}

contract Handler {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    AssurancePool public pool;

    constructor(AssurancePool p) {
        pool = p;
    }
    receive() external payable {}

    function actor(uint256 n) internal pure returns (address) {
        return address(uint160(0x1000 + n % 4));
    }

    function contribute(uint256 who, uint256 n) external {
        n = 1 + n % 1 ether;
        address user = actor(who);
        vm.deal(user, n);
        vm.prank(user);
        try pool.contribute{value: n}(n) {} catch {}
    }

    function refund(uint256 who) external {
        vm.prank(actor(who));
        try pool.claimRefund() {} catch {}
    }

    function release() external {
        try pool.release() {} catch {}
    }

    function advance(uint256 n) external {
        vm.warp(block.timestamp + n % 100);
    }

    function forceDonation(uint256 n) external {
        vm.deal(address(pool), address(pool).balance + n % 1 ether);
    }
}

contract AssuranceInvariant {
    AssurancePool pool;
    Handler handler;
    address beneficiary;
    address asset;
    uint256 target;
    uint256 deadline;

    function setUp() public {
        address[] memory assets = new address[](0);
        AssurancePoolFactory factory = new AssurancePoolFactory(assets);
        beneficiary = address(0xB0B);
        pool = AssurancePool(
            factory.createPool(
                PoolConfig(beneficiary, address(0), 10 ether, block.timestamp + 1000, "data:test", bytes32(uint256(1)))
            )
        );
        target = pool.target();
        deadline = pool.deadline();
        asset = pool.asset();
        handler = new Handler(pool);
    }

    function targetContracts() public view returns (address[] memory a) {
        a = new address[](1);
        a[0] = address(handler);
    }

    function invariant_accounting() public view {
        require(pool.accepted() <= target);
        require(pool.refunded() + pool.released() <= pool.accepted());
        require(address(pool).balance >= pool.accepted() - pool.refunded() - pool.released());
        require(pool.refunded() == 0 || pool.released() == 0);
        require(
            pool.beneficiary() == beneficiary && pool.target() == target && pool.deadline() == deadline
                && pool.asset() == asset
        );
    }
}

contract ReenterReceiver {
    AssurancePool public pool;
    bool public attempted;

    function setPool(AssurancePool p) external {
        pool = p;
    }

    receive() external payable {
        attempted = true;
        try pool.release() {
            revert("reentry succeeded");
        } catch {}
    }
}

contract ReentrancyTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testReleaseReentry() public {
        address[] memory tokens = new address[](0);
        AssurancePoolFactory factory = new AssurancePoolFactory(tokens);
        ReenterReceiver receiver = new ReenterReceiver();
        AssurancePool pool = AssurancePool(
            factory.createPool(
                PoolConfig(
                    address(receiver), address(0), 1 ether, block.timestamp + 100, "data:test", bytes32(uint256(1))
                )
            )
        );
        receiver.setPool(pool);
        vm.deal(address(this), 1 ether);
        pool.contribute{value: 1 ether}(1 ether);
        pool.release();
        require(receiver.attempted() && address(receiver).balance == 1 ether && pool.released() == 1 ether);
    }
}
