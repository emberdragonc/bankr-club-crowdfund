// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BankrClubCrowdfund
 * @notice Crowdfund for Bankr Club members to pool ETH and acquire bankrclub.eth
 * @dev Only Bankr Club NFT holders can contribute. Overage buys $CLAWDIA and burns it.
 */
contract BankrClubCrowdfund is ReentrancyGuard {
    // ============ Constants ============
    
    /// @notice Bankr Club NFT contract on Base
    IERC721 public constant BANKR_CLUB_NFT = IERC721(0x9FAb8C51f911f0ba6dab64fD6E979BcF6424Ce82);
    
    /// @notice $CLAWDIA token on Base
    address public constant CLAWDIA_TOKEN = 0xbbd9aDe16525acb4B336b6dAd3b9762901522B07;
    
    /// @notice Burn address for $CLAWDIA
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    
    /// @notice Target amount to raise (0.35 ETH for bankrclub.eth - discounted!)
    uint256 public constant TARGET_AMOUNT = 0.35 ether;
    
    // ============ State ============
    
    /// @notice Total ETH contributed
    uint256 public totalContributed;
    
    /// @notice Contributions per address
    mapping(address => uint256) public contributions;
    
    /// @notice List of contributors for iteration
    address[] public contributors;
    
    /// @notice Whether target has been reached and funds withdrawn
    bool public targetReached;
    
    /// @notice Whether the crowdfund is active
    bool public isActive;
    
    /// @notice Admin address (for executing ENS purchase)
    address public admin;
    
    /// @notice Deadline for contributions (0 = no deadline, stays open until admin closes)
    uint256 public deadline;
    
    // ============ Events ============
    
    event Contributed(address indexed contributor, uint256 amount, uint256 totalContributed);
    event TargetReached(uint256 totalAmount);
    event FundsWithdrawn(address indexed admin, uint256 amount);
    event OverageBurned(uint256 clawdiaAmount);
    event Refunded(address indexed contributor, uint256 amount);
    event CrowdfundClosed();
    
    // ============ Errors ============
    
    error NotBankrClubMember();
    error CrowdfundNotActive();
    error TargetAlreadyReached();
    error TargetNotReached();
    error DeadlinePassed();
    error OnlyAdmin();
    error NothingToRefund();
    error TransferFailed();
    
    // ============ Modifiers ============
    
    modifier onlyBankrClubMember() {
        if (BANKR_CLUB_NFT.balanceOf(msg.sender) == 0) revert NotBankrClubMember();
        _;
    }
    
    modifier onlyActive() {
        if (!isActive) revert CrowdfundNotActive();
        if (deadline > 0 && block.timestamp > deadline) revert DeadlinePassed();
        _;
    }
    
    modifier onlyAdmin() {
        if (msg.sender != admin) revert OnlyAdmin();
        _;
    }
    
    // ============ Constructor ============
    
    constructor(uint256 _deadline) {
        admin = msg.sender;
        isActive = true;
        deadline = _deadline;
    }
    
    // ============ External Functions ============
    
    /**
     * @notice Contribute ETH to the crowdfund
     * @dev Only Bankr Club NFT holders can contribute
     */
    function contribute() external payable onlyBankrClubMember onlyActive nonReentrant {
        if (targetReached) revert TargetAlreadyReached();
        
        uint256 amount = msg.value;
        
        // Track new contributor
        if (contributions[msg.sender] == 0) {
            contributors.push(msg.sender);
        }
        
        contributions[msg.sender] += amount;
        totalContributed += amount;
        
        emit Contributed(msg.sender, amount, totalContributed);
        
        // Check if target reached
        if (totalContributed >= TARGET_AMOUNT) {
            targetReached = true;
            emit TargetReached(totalContributed);
        }
    }
    
    /**
     * @notice Withdraw funds after target is reached (admin only)
     * @dev Sends TARGET_AMOUNT to admin for ENS purchase
     */
    function withdrawForPurchase() external onlyAdmin nonReentrant {
        if (!targetReached) revert TargetNotReached();
        
        uint256 amountToWithdraw = TARGET_AMOUNT;
        
        // Close the crowdfund
        isActive = false;
        
        // Send funds to admin for ENS purchase
        (bool success, ) = admin.call{value: amountToWithdraw}("");
        if (!success) revert TransferFailed();
        
        emit FundsWithdrawn(admin, amountToWithdraw);
        emit CrowdfundClosed();
    }
    
    /**
     * @notice Handle overage by buying and burning $CLAWDIA
     * @dev Called after ENS purchase. Overage should be swapped to CLAWDIA and burned.
     * @param swapper Address of DEX/aggregator to use for swap
     * @param swapData Calldata for the swap
     */
    function burnOverage(address swapper, bytes calldata swapData) external onlyAdmin nonReentrant {
        uint256 overage = address(this).balance;
        if (overage == 0) return;
        
        // Execute swap (overage ETH -> CLAWDIA)
        (bool swapSuccess, ) = swapper.call{value: overage}(swapData);
        if (!swapSuccess) revert TransferFailed();
        
        // Burn all CLAWDIA received
        uint256 clawdiaBalance = IERC20(CLAWDIA_TOKEN).balanceOf(address(this));
        if (clawdiaBalance > 0) {
            IERC20(CLAWDIA_TOKEN).transfer(BURN_ADDRESS, clawdiaBalance);
            emit OverageBurned(clawdiaBalance);
        }
    }
    
    /**
     * @notice Refund contributions if crowdfund fails/cancelled
     * @dev Only available if target not reached and crowdfund closed
     */
    function refund() external nonReentrant {
        if (isActive) revert CrowdfundNotActive(); // Must be closed
        if (targetReached) revert TargetAlreadyReached(); // Can't refund if successful
        
        uint256 amount = contributions[msg.sender];
        if (amount == 0) revert NothingToRefund();
        
        contributions[msg.sender] = 0;
        
        (bool success, ) = msg.sender.call{value: amount}("");
        if (!success) revert TransferFailed();
        
        emit Refunded(msg.sender, amount);
    }
    
    /**
     * @notice Cancel the crowdfund (admin only)
     * @dev Allows refunds to be claimed
     */
    function cancel() external onlyAdmin {
        isActive = false;
        emit CrowdfundClosed();
    }
    
    // ============ View Functions ============
    
    /**
     * @notice Check if an address is a Bankr Club member
     */
    function isBankrClubMember(address account) external view returns (bool) {
        return BANKR_CLUB_NFT.balanceOf(account) > 0;
    }
    
    /**
     * @notice Get progress as percentage (0-100, can exceed 100 if overfunded)
     */
    function getProgress() external view returns (uint256) {
        return (totalContributed * 100) / TARGET_AMOUNT;
    }
    
    /**
     * @notice Get remaining amount needed to reach target
     */
    function getRemainingAmount() external view returns (uint256) {
        if (totalContributed >= TARGET_AMOUNT) return 0;
        return TARGET_AMOUNT - totalContributed;
    }
    
    /**
     * @notice Get number of contributors
     */
    function getContributorCount() external view returns (uint256) {
        return contributors.length;
    }
    
    /**
     * @notice Get all contributors and their amounts
     */
    function getAllContributions() external view returns (address[] memory, uint256[] memory) {
        uint256 length = contributors.length;
        uint256[] memory amounts = new uint256[](length);
        
        for (uint256 i = 0; i < length; i++) {
            amounts[i] = contributions[contributors[i]];
        }
        
        return (contributors, amounts);
    }
    
    // ============ Receive ============
    
    receive() external payable {
        // Accept ETH for overage swap returns
    }
}
