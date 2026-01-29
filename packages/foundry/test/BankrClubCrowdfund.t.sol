// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/BankrClubCrowdfund.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";

// Mock Bankr Club NFT for testing
contract MockBankrClubNFT is ERC721 {
    uint256 private _tokenIdCounter;
    
    constructor() ERC721("Bankr Club", "BANKR") {}
    
    function mint(address to) external returns (uint256) {
        uint256 tokenId = _tokenIdCounter++;
        _mint(to, tokenId);
        return tokenId;
    }
}

contract BankrClubCrowdfundTest is Test {
    BankrClubCrowdfund public crowdfund;
    MockBankrClubNFT public mockNFT;
    
    address public admin = address(this);
    address public member1 = address(0x1);
    address public member2 = address(0x2);
    address public nonMember = address(0x3);
    
    uint256 constant TARGET = 0.69 ether;
    
    function setUp() public {
        // Deploy mock NFT
        mockNFT = new MockBankrClubNFT();
        
        // Note: In production, the contract uses the real Bankr Club NFT address
        // For testing, we'd need to either:
        // 1. Fork Base mainnet
        // 2. Mock the NFT contract at the expected address
        // This test uses a simplified approach
        
        // Deploy crowdfund with 7 day deadline
        crowdfund = new BankrClubCrowdfund(block.timestamp + 7 days);
        
        // Give members some ETH
        vm.deal(member1, 1 ether);
        vm.deal(member2, 1 ether);
        vm.deal(nonMember, 1 ether);
    }
    
    function test_InitialState() public view {
        assertEq(crowdfund.admin(), admin);
        assertEq(crowdfund.isActive(), true);
        assertEq(crowdfund.targetReached(), false);
        assertEq(crowdfund.totalContributed(), 0);
        assertEq(crowdfund.TARGET_AMOUNT(), TARGET);
    }
    
    function test_GetProgress() public view {
        assertEq(crowdfund.getProgress(), 0);
        assertEq(crowdfund.getRemainingAmount(), TARGET);
    }
    
    function test_AdminCanCancel() public {
        crowdfund.cancel();
        assertEq(crowdfund.isActive(), false);
    }
    
    function test_NonAdminCannotCancel() public {
        vm.prank(member1);
        vm.expectRevert(BankrClubCrowdfund.OnlyAdmin.selector);
        crowdfund.cancel();
    }
    
    function test_CannotWithdrawBeforeTarget() public {
        vm.expectRevert(BankrClubCrowdfund.TargetNotReached.selector);
        crowdfund.withdrawForPurchase();
    }
}

// Fork tests that run against Base mainnet
contract BankrClubCrowdfundForkTest is Test {
    BankrClubCrowdfund public crowdfund;
    
    address constant BANKR_CLUB_NFT = 0x9FAb8C51f911f0ba6dab64fD6E979BcF6424Ce82;
    
    // Known Bankr Club holder (replace with actual holder address from Base)
    address public knownHolder;
    address public nonHolder = address(0xdead);
    
    uint256 baseFork;
    
    function setUp() public {
        // Create fork of Base mainnet
        // Requires BASE_RPC_URL env var
        string memory rpcUrl = vm.envOr("BASE_RPC_URL", string("https://mainnet.base.org"));
        baseFork = vm.createFork(rpcUrl);
        vm.selectFork(baseFork);
        
        // Deploy crowdfund
        crowdfund = new BankrClubCrowdfund(block.timestamp + 7 days);
        
        // Find a known holder by checking balanceOf
        // In real tests, you'd use a known address
        vm.deal(nonHolder, 1 ether);
    }
    
    function test_Fork_NonMemberCannotContribute() public {
        vm.prank(nonHolder);
        vm.expectRevert(BankrClubCrowdfund.NotBankrClubMember.selector);
        crowdfund.contribute{value: 0.1 ether}();
    }
    
    function test_Fork_CheckMembership() public view {
        // Verify the NFT contract exists on fork
        uint256 size;
        assembly {
            size := extcodesize(BANKR_CLUB_NFT)
        }
        assertTrue(size > 0, "Bankr Club NFT contract should exist on Base");
    }
}
