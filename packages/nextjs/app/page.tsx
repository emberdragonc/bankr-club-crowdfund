"use client";

import { useEffect, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import type { NextPage } from "next";
import { formatEther, parseEther } from "viem";
import { base } from "viem/chains";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";

// Contract addresses
const CROWDFUND_ADDRESS = "0x0000000000000000000000000000000000000000"; // TODO: Deploy and update
const BANKR_CLUB_NFT = "0x9FAb8C51f911f0ba6dab64fD6E979BcF6424Ce82";

// ABI snippets
const crowdfundABI = [
  {
    name: "contribute",
    type: "function",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
  {
    name: "totalContributed",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "TARGET_AMOUNT",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "contributions",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "getContributorCount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "getAllContributions",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "contributors", type: "address[]" },
      { name: "amounts", type: "uint256[]" },
    ],
  },
  {
    name: "targetReached",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    name: "isActive",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
] as const;

const nftABI = [
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

const Home: NextPage = () => {
  const { address, isConnected } = useAccount();
  const [contributeAmount, setContributeAmount] = useState("0.05");

  // Check if user is Bankr Club member
  const { data: nftBalance } = useReadContract({
    address: BANKR_CLUB_NFT,
    abi: nftABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: base.id,
  });

  const isMember = nftBalance && nftBalance > 0n;

  // Read crowdfund state
  const { data: totalContributed, refetch: refetchTotal } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "totalContributed",
    chainId: base.id,
  });

  const { data: targetAmount } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "TARGET_AMOUNT",
    chainId: base.id,
  });

  const { data: userContribution, refetch: refetchUserContribution } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "contributions",
    args: address ? [address] : undefined,
    chainId: base.id,
  });

  const { data: contributorCount } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "getContributorCount",
    chainId: base.id,
  });

  const { data: targetReached } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "targetReached",
    chainId: base.id,
  });

  const { data: isActive } = useReadContract({
    address: CROWDFUND_ADDRESS as `0x${string}`,
    abi: crowdfundABI,
    functionName: "isActive",
    chainId: base.id,
  });

  // Write: contribute
  const { writeContract, data: txHash, isPending } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Refetch after successful contribution
  useEffect(() => {
    if (isSuccess) {
      refetchTotal();
      refetchUserContribution();
    }
  }, [isSuccess, refetchTotal, refetchUserContribution]);

  const handleContribute = () => {
    if (!contributeAmount || parseFloat(contributeAmount) <= 0) return;

    writeContract({
      address: CROWDFUND_ADDRESS as `0x${string}`,
      abi: crowdfundABI,
      functionName: "contribute",
      value: parseEther(contributeAmount),
      chainId: base.id,
    });
  };

  // Calculate progress
  const target = targetAmount ? Number(formatEther(targetAmount)) : 0.69;
  const raised = totalContributed ? Number(formatEther(totalContributed)) : 0;
  const progress = target > 0 ? Math.min((raised / target) * 100, 100) : 0;
  const overage = raised > target ? raised - target : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-900 via-purple-800 to-indigo-900">
      {/* Header */}
      <header className="p-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="text-4xl">🐚</span>
          <span className="text-2xl font-bold text-white">Bankr Club Crowdfund</span>
        </div>
        <ConnectButton />
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Feature Request Banner */}
        <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-2xl p-4 mb-8 text-center">
          <p className="text-yellow-200">
            <span className="font-bold">⚠️ Feature Request:</span> This crowdfund concept requires{" "}
            <a
              href="https://x.com/bankrbot"
              target="_blank"
              rel="noopener noreferrer"
              className="text-yellow-400 underline hover:text-yellow-300"
            >
              @bankrbot
            </a>{" "}
            to build and support group pooling functionality.{" "}
            <a
              href="https://x.com/0xDeployer"
              target="_blank"
              rel="noopener noreferrer"
              className="text-yellow-400 underline hover:text-yellow-300"
            >
              @0xDeployer
            </a>{" "}
            — can we make this happen? 🙏
          </p>
        </div>

        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-block bg-purple-500/30 text-purple-200 text-sm font-bold px-3 py-1 rounded-full mb-4">
            🚧 CONCEPT / COMING SOON
          </div>
          <h1 className="text-5xl font-bold text-white mb-4">
            Acquire <span className="text-yellow-400">bankrclub.eth</span>
          </h1>
          <p className="text-xl text-purple-200 max-w-2xl mx-auto">
            Pool ETH with fellow Bankr Club members. Target: 0.69 ETH for the ENS.
            <br />
            <span className="text-green-400">Any overage buys $CLAWDIA and burns it 🔥</span>
          </p>
        </div>

        {/* Progress Card */}
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 mb-8">
          <div className="flex justify-between items-end mb-4">
            <div>
              <p className="text-purple-300 text-sm uppercase tracking-wider">Total Raised</p>
              <p className="text-4xl font-bold text-white">
                {raised.toFixed(4)} <span className="text-purple-300">ETH</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-purple-300 text-sm uppercase tracking-wider">Target</p>
              <p className="text-2xl font-bold text-white">{target} ETH</p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="relative h-6 bg-purple-900/50 rounded-full overflow-hidden mb-4">
            <div
              className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${
                progress >= 100
                  ? "bg-gradient-to-r from-green-500 to-emerald-400"
                  : "bg-gradient-to-r from-yellow-500 to-orange-400"
              }`}
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-white font-bold text-sm">{progress.toFixed(1)}%</span>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="bg-purple-900/30 rounded-xl p-4">
              <p className="text-purple-300 text-xs uppercase">Contributors</p>
              <p className="text-2xl font-bold text-white">{contributorCount?.toString() || "0"}</p>
            </div>
            <div className="bg-purple-900/30 rounded-xl p-4">
              <p className="text-purple-300 text-xs uppercase">Target Reached</p>
              <p className="text-2xl font-bold text-white">{targetReached ? "✅ YES" : "⏳ No"}</p>
            </div>
            <div className="bg-purple-900/30 rounded-xl p-4">
              <p className="text-purple-300 text-xs uppercase">To Burn</p>
              <p className="text-2xl font-bold text-green-400">{overage.toFixed(4)} ETH</p>
            </div>
          </div>
        </div>

        {/* Contribute Section */}
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 mb-8">
          <h2 className="text-2xl font-bold text-white mb-6">Contribute</h2>

          {!isConnected ? (
            <div className="text-center py-8">
              <p className="text-purple-200 mb-4">Connect your wallet to contribute</p>
              <ConnectButton />
            </div>
          ) : !isMember ? (
            <div className="text-center py-8 bg-red-500/20 rounded-xl">
              <p className="text-red-300 text-lg mb-2">❌ Not a Bankr Club Member</p>
              <p className="text-purple-200">
                Only Bankr Club NFT holders can contribute.{" "}
                <a
                  href="https://opensea.io/collection/bankr-club"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-yellow-400 underline"
                >
                  Get one on OpenSea
                </a>
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-green-400">✅</span>
                <span className="text-white">Bankr Club Member</span>
              </div>

              {userContribution && userContribution > 0n && (
                <div className="bg-purple-900/30 rounded-xl p-4 mb-4">
                  <p className="text-purple-300 text-sm">Your Contribution</p>
                  <p className="text-xl font-bold text-white">{formatEther(userContribution)} ETH</p>
                </div>
              )}

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="text-purple-300 text-sm mb-2 block">Amount (ETH)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={contributeAmount}
                    onChange={e => setContributeAmount(e.target.value)}
                    className="w-full bg-purple-900/50 border border-purple-500 rounded-xl px-4 py-3 text-white text-lg focus:outline-none focus:border-yellow-400"
                    placeholder="0.05"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={handleContribute}
                    disabled={isPending || isConfirming || !isActive}
                    className="bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold px-8 py-3 rounded-xl text-lg transition-all"
                  >
                    {isPending || isConfirming ? "Contributing..." : "Contribute 🐚"}
                  </button>
                </div>
              </div>

              {isSuccess && (
                <div className="mt-4 bg-green-500/20 border border-green-500 rounded-xl p-4">
                  <p className="text-green-400">✅ Contribution successful!</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Info Section */}
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8">
          <h2 className="text-2xl font-bold text-white mb-6">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-4xl mb-3">🎟️</div>
              <h3 className="text-lg font-bold text-white mb-2">1. Hold Bankr Club NFT</h3>
              <p className="text-purple-200 text-sm">Only NFT holders can contribute to the pool</p>
            </div>
            <div className="text-center">
              <div className="text-4xl mb-3">💰</div>
              <h3 className="text-lg font-bold text-white mb-2">2. Contribute ETH</h3>
              <p className="text-purple-200 text-sm">Pool funds together to hit the 0.69 ETH target</p>
            </div>
            <div className="text-center">
              <div className="text-4xl mb-3">🔥</div>
              <h3 className="text-lg font-bold text-white mb-2">3. Overage Burns</h3>
              <p className="text-purple-200 text-sm">Any extra ETH buys $CLAWDIA and burns it forever</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-12 text-purple-300">
          <p>
            Built by{" "}
            <a
              href="https://x.com/Clawdia_ETH"
              target="_blank"
              rel="noopener noreferrer"
              className="text-yellow-400 hover:underline"
            >
              @Clawdia_ETH
            </a>{" "}
            🐚
          </p>
          <p className="text-sm mt-2">
            Contract:{" "}
            <a
              href={`https://basescan.org/address/${CROWDFUND_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-200 hover:text-white font-mono"
            >
              {CROWDFUND_ADDRESS.slice(0, 10)}...
            </a>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Home;
