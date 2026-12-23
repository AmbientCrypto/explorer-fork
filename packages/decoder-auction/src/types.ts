export type AuctionAccountType =
    | 'bundleEscrowV2'
    | 'bundleVerifierPageV2'
    | 'configPolicyV2'
    | 'legacyConfig'
    | 'bundleVerificationDispute'
    | 'minerFluxBalance'
    | 'replayAnchorV1'
    | 'replayClassRemovalV1';

export type AuctionEnum = {
    name: string;
    value: number;
    terminal?: boolean;
};

export type AuctionTierConfig = {
    activeAuctionDuration: number;
    auctionCreditsMultiplier: number;
    bidCommitmentAmountMultiplier: number;
    bidRevealDuration: number;
    bundleDuration: number;
    claimWindowSlots: number;
    jobSubmissionDurationSlots: number;
    maxContextLengthTokens: number;
    requestsPerBundle: number;
    resultWindowSlots: number;
    settlementWindowSlots: number;
    verificationWindowSlots: number;
};

export type BundleEscrowReservedInfo = {
    maxAuctionCreditsPerUpdate: number;
    missedVerificationDisputeWindowSlots: number;
    paidVerificationDisputeBondLamports: number;
    paidVerificationDisputeWindowSlots: number;
    provisionalChallengeDeadlineSlot: number;
    replacementVerificationWindowSlots: number;
    verifierCount: number;
    verifierQuorum: number;
    verifierSelectionEpoch: number;
    verifierSelectionPending: boolean;
    verifierSelectionPhase: AuctionEnum;
    verifierSelectionSlot: number;
    winnerAuctionCredits: number;
};

export type BundleEscrowLifecycleV4Info = {
    allocatedPageBitmap: number;
    expectedPageCount: number;
    preReplayDisputeRound: number;
    replayDisputeRound: number;
    replayLaneFlag: number;
    smallCreditAmount: number;
    smallCreditMint: string;
};

export type BundleEscrowPricingV4Info = {
    pricingCommitment: string;
    pricingCommitmentBase58: string;
    pricingPostedPageBitmap: number;
    pricingSealed: boolean;
};

export type FluxEscrowAwardInfo = {
    claimed: boolean;
    hasFluxPricing: boolean;
    lamports: number;
    microLamports: number;
};

export type BundleEscrowV2Info = {
    acceptedOutputTokens: number;
    auctionHash: string;
    auctionHashBase58?: string;
    bundleHash: string;
    bundleHashBase58?: string;
    bundleVersion: number;
    claimDeadlineSlot: number;
    clearingPricePerOutputToken: number;
    coordinator: string;
    escrowLamports: number;
    fluxAward?: FluxEscrowAwardInfo;
    headerFlags?: number;
    layoutVersion: string;
    lifecycle?: BundleEscrowLifecycleV4Info;
    maxOutputTokens: number;
    ordinaryPayoutPending?: boolean;
    paidDisputeBondBps?: number;
    postedOutputTokens: number;
    pricing?: BundleEscrowPricingV4Info;
    quorumVerifierBitmap: number;
    quorumVerifierIndexes?: number[];
    refundRetentionStarted?: boolean;
    requesterRefundRecipient: string;
    reserved?: BundleEscrowReservedInfo;
    resultDeadlineSlot: number;
    resultHash: string;
    resultHashBase58?: string;
    rewardTier: AuctionEnum;
    selectedVerifierIndexes?: number[];
    selectedVerifiers: string[];
    settlementDeadlineSlot: number;
    smallMint?: string;
    status: AuctionEnum;
    totalInputTokens: number;
    verificationDeadlineSlot: number;
    verificationHash: string;
    verificationHashBase58?: string;
    verifierPageCount: number;
    verifierRewardClaimedBitmap: number;
    verifierRewardClaimedIndexes?: number[];
    verifierRewardRemaining: number[];
    winnerNodePubkey: string;
    winnerPayoutLamports: number;
    winnerRewardClaimed: boolean;
    winnerVoteAccount: string;
};

export type BundleVerifierPageV2Entry = {
    acceptedOutputTokens: number;
    assignedVerifiersTokenRanges: number[];
    jobId: string;
    postedOutputTokens: number;
    verdict: AuctionEnum;
    verifierClaimedBitmap: number;
    verifierClaimedIndexes?: number[];
    verifierRewardTokens: number[];
};

export type BundleJobPricingV4Entry = {
    jobId: string;
    maxOutputTokens: number;
    pricePerOutputToken: number;
};

export type BundleVerifierPageLifecycleV4Info = {
    funder: string;
    inputTokens: number[];
    settlementDeadlineSlot: number;
};

export type BundleVerifierPagePricingV4Info = {
    pricingEntries: BundleJobPricingV4Entry[];
    pricingEntryCount: number;
};

export type FluxPagePricingInfo = {
    jobBitmap: number;
    microLamports: number[];
};

export type BundleVerifierPageV2Info = {
    bundleEscrow: string;
    entries: BundleVerifierPageV2Entry[];
    entryCount: number;
    fluxPricing?: FluxPagePricingInfo;
    inputTokens?: number[];
    layoutVersion: string;
    lifecycle?: BundleVerifierPageLifecycleV4Info;
    pageIndex: number;
    pricing?: BundleVerifierPagePricingV4Info;
};

export type ConfigPolicyV2Info = {
    adminAuthorities: string[];
    adminAuthorityIndexes?: number[];
    bump: number;
    disputeVerificationWindowSlots?: number;
    maxAuctionCreditsPerUpdate: number;
    minimumBundleAuctionPairs: number;
    missedVerificationDisputeWindowSlots?: number;
    paidVerificationDisputeBondLamports?: number;
    paidVerificationDisputeWindowSlots?: number;
    policyFlags: {
        bits: number;
        names: string[];
    };
    serviceAuthorities: string[];
    serviceAuthorityIndexes?: number[];
    smallCreditEnabled?: boolean;
    smallCreditMint?: string;
    smallCreditSlashAuthority?: string;
    smallCreditSlashSequence?: number;
    tierConfigs: Record<string, AuctionTierConfig>;
    v2AccountLayoutVersion: string | { invalid: true; raw: number };
    v2VerifierQuorum: number;
    v2VerifiersPerAuction: number;
};

export type LegacyConfigInfo = {
    bump: number;
    minimumBundleAuctionPairs: number;
    updateAuthority: string;
};

export type BundleDisputeEvidenceV4Info = {
    authorized: boolean;
    bondDisposition: AuctionEnum;
    disputeRound: number;
    pageHashes: string[];
    pageHashesBase58: string[];
    verificationHash: string;
    verificationHashBase58: string;
};

export type BundleVerificationDisputeInfo = {
    bondLamports: number;
    bondRefundRecipient: string;
    bump: number;
    bundleEscrow: string;
    evidence?: BundleDisputeEvidenceV4Info;
    kind: AuctionEnum;
    layoutVersion: string;
    originalVerdict: AuctionEnum;
    replacementDeadlineSlot: number;
    replacementVerifierCount: number;
    replacementVerifierQuorum: number;
    replacementVerifiers: string[];
};

export type MinerFluxBalanceInfo = {
    amb: number;
    lamports: number;
    microLamports: number;
};

export type ReplayAnchorEntryV1Info = {
    commitSha256: string;
    commitSha256Base58: string;
    slot: number;
    spanId: number;
};

export type ReplayAnchorV1Info = {
    anchorCount: number;
    bump: number;
    engine: string;
    engineBase58: string;
    firstSpanId: number;
    minerNode: string;
    recent: ReplayAnchorEntryV1Info[];
};

export type ReplayClassRemovalV1Info = {
    removalSeq: number;
};

export type AuctionDecodedAccount =
    | { info: BundleEscrowV2Info; type: 'bundleEscrowV2' }
    | { info: BundleVerifierPageV2Info; type: 'bundleVerifierPageV2' }
    | { info: ConfigPolicyV2Info; type: 'configPolicyV2' }
    | { info: LegacyConfigInfo; type: 'legacyConfig' }
    | { info: BundleVerificationDisputeInfo; type: 'bundleVerificationDispute' }
    | { info: MinerFluxBalanceInfo; type: 'minerFluxBalance' }
    | { info: ReplayAnchorV1Info; type: 'replayAnchorV1' }
    | { info: ReplayClassRemovalV1Info; type: 'replayClassRemovalV1' };

export type AuctionDecodedInstruction = {
    info: Record<string, unknown>;
    type: string;
};
