// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/BankrClubCrowdfund.sol";

contract DeployBankrClubCrowdfund is Script {
    function run() external {
        // No deadline - crowdfund stays open until admin closes it
        // Overage beyond 0.69 ETH = more $CLAWDIA to burn
        uint256 deadline = 0;
        
        vm.startBroadcast();
        
        BankrClubCrowdfund crowdfund = new BankrClubCrowdfund(deadline);
        
        console.log("BankrClubCrowdfund deployed to:", address(crowdfund));
        console.log("Admin:", crowdfund.admin());
        console.log("Target:", crowdfund.TARGET_AMOUNT());
        console.log("Deadline:", crowdfund.deadline());
        
        vm.stopBroadcast();
    }
}
