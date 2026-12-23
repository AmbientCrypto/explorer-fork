import { parseAccountData } from '@codama/dynamic-parsers';
import type { ReadonlyUint8Array } from '@solana/kit';

import {
    bitmapIndexes,
    CONFIG_POLICY_TIER_ORDER,
    decodeBondDisposition,
    decodeBundleStatus,
    decodeCodamaBytes,
    decodeConfigLayoutVersion,
    decodeDisputeKind,
    decodeHashField,
    decodePolicyFlags,
    decodeRequestTier,
    decodeSelectionPhase,
    decodeVerdict,
    encodePubkeyBytes,
    isRecord,
    nonDefaultPubkeyIndexes,
    toNumber,
    toNumberArray,
    toSafeNumber,
    toStringArray,
    toStringValue,
} from './enums.js';
import { AUCTION_CODAMA_IDL } from './idl.js';
import { AUCTION_CONFIG_POLICY_V2_PDA, AUCTION_LEGACY_CONFIG_PDA } from './program-ids.js';
import type {
    AuctionDecodedAccount,
    AuctionTierConfig,
    BundleDisputeEvidenceV4Info,
    BundleEscrowLifecycleV4Info,
    BundleEscrowPricingV4Info,
    BundleEscrowReservedInfo,
    BundleEscrowV2Info,
    BundleJobPricingV4Entry,
    BundleVerificationDisputeInfo,
    BundleVerifierPageLifecycleV4Info,
    BundleVerifierPagePricingV4Info,
    BundleVerifierPageV2Entry,
    BundleVerifierPageV2Info,
    ConfigPolicyV2Info,
    FluxEscrowAwardInfo,
    FluxPagePricingInfo,
    LegacyConfigInfo,
    MinerFluxBalanceInfo,
    ReplayAnchorEntryV1Info,
    ReplayAnchorV1Info,
    ReplayClassRemovalV1Info,
} from './types.js';

export interface DecodeAuctionAccountOptions {
    address?: string | undefined;
}

const LEGACY_CONFIG_BYTE_LENGTH = 48;
const REFUND_RETENTION_STARTED_FLAG = 1;

const ESCROW_LAYOUT_VERSIONS: Readonly<Record<string, string>> = {
    bundleEscrowV1: 'v1',
    bundleEscrowV2: 'v2',
    bundleEscrowV3: 'v3',
    bundleEscrowV4: 'v4Flux',
    bundleEscrowV4Original: 'v4',
};

const VERIFIER_PAGE_LAYOUT_VERSIONS: Readonly<Record<string, string>> = {
    bundleVerifierPageV1: 'v1',
    bundleVerifierPageV2: 'v2',
    bundleVerifierPageV3: 'v3',
    bundleVerifierPageV4: 'v4Flux',
    bundleVerifierPageV4Original: 'v4',
};

const DISPUTE_LAYOUT_VERSIONS: Readonly<Record<string, string>> = {
    bundleVerificationDisputeV2: 'v2',
    bundleVerificationDisputeV4: 'v4',
};

export function decodeAuctionAccount(
    data: ReadonlyUint8Array,
    options?: DecodeAuctionAccountOptions,
): AuctionDecodedAccount | undefined {
    try {
        const parsed = parseAccountData(AUCTION_CODAMA_IDL, data);
        if (parsed) {
            const accountNode = parsed.path[parsed.path.length - 1];
            const accountName = accountNode?.kind === 'accountNode' ? accountNode.name : undefined;
            if (!accountName || !isRecord(parsed.data)) {
                return undefined;
            }
            return normalizeCodamaAccount(accountName, parsed.data, options?.address);
        }
    } catch {
        return undefined;
    }

    return decodeLegacyConfigAccount(data, options?.address);
}

function normalizeCodamaAccount(
    accountName: string,
    raw: Record<string, unknown>,
    address: string | undefined,
): AuctionDecodedAccount | undefined {
    if (Object.prototype.hasOwnProperty.call(ESCROW_LAYOUT_VERSIONS, accountName)) {
        const layoutVersion = ESCROW_LAYOUT_VERSIONS[accountName];
        if (!layoutVersion) return undefined;
        const info = normalizeBundleEscrow(layoutVersion, raw);
        return info ? { info, type: 'bundleEscrowV2' } : undefined;
    }

    if (Object.prototype.hasOwnProperty.call(VERIFIER_PAGE_LAYOUT_VERSIONS, accountName)) {
        const layoutVersion = VERIFIER_PAGE_LAYOUT_VERSIONS[accountName];
        if (!layoutVersion) return undefined;
        const info = normalizeBundleVerifierPage(layoutVersion, raw);
        return info ? { info, type: 'bundleVerifierPageV2' } : undefined;
    }

    if (Object.prototype.hasOwnProperty.call(DISPUTE_LAYOUT_VERSIONS, accountName)) {
        const layoutVersion = DISPUTE_LAYOUT_VERSIONS[accountName];
        if (!layoutVersion) return undefined;
        const info = normalizeBundleVerificationDispute(layoutVersion, raw);
        return info ? { info, type: 'bundleVerificationDispute' } : undefined;
    }

    switch (accountName) {
        case 'configPolicyV2': {
            const info = normalizeConfigPolicyV2(raw, address);
            return info ? { info, type: 'configPolicyV2' } : undefined;
        }
        case 'minerFluxBalance': {
            const info = normalizeMinerFluxBalance(raw);
            return info ? { info, type: 'minerFluxBalance' } : undefined;
        }
        case 'replayAnchorV1': {
            const info = normalizeReplayAnchorV1(raw);
            return info ? { info, type: 'replayAnchorV1' } : undefined;
        }
        case 'replayClassRemovalV1': {
            const info = normalizeReplayClassRemovalV1(raw);
            return info ? { info, type: 'replayClassRemovalV1' } : undefined;
        }
        default:
            return undefined;
    }
}

function normalizeBundleEscrow(layoutVersion: string, raw: Record<string, unknown>): BundleEscrowV2Info | undefined {
    const header = isRecord(raw['header']) ? raw['header'] : undefined;
    const data = isRecord(raw['data']) ? raw['data'] : undefined;
    if (!data) {
        return undefined;
    }

    const bundleHash = decodeHashField(data['bundleHash']);
    const auctionHash = decodeHashField(data['auctionHash']);
    const resultHash = decodeHashField(data['resultHash']);
    const verificationHash = decodeHashField(data['verificationHash']);
    const selectedVerifiers = toStringArray(data['selectedVerifiers']);
    const verifierRewardClaimedBitmap = toNumber(data['verifierRewardClaimedBitmap']);
    const quorumVerifierBitmap = toNumber(data['quorumVerifierBitmap']);
    const headerFlags = header ? toNumber(header['flags']) : 0;

    const reserved = isRecord(raw['reserved']) ? normalizeBundleEscrowReserved(raw['reserved']) : undefined;
    const lifecycle = isRecord(raw['lifecycle']) ? normalizeBundleEscrowLifecycle(raw['lifecycle']) : undefined;
    const pricing = isRecord(raw['pricing']) ? normalizeBundleEscrowPricing(raw['pricing']) : undefined;
    const fluxAward = isRecord(raw['fluxAward']) ? normalizeFluxEscrowAward(raw['fluxAward']) : undefined;
    const small = isRecord(raw['small']) ? toStringValue(raw['small']['mint']) : undefined;

    return {
        acceptedOutputTokens: toNumber(data['acceptedOutputTokens']),
        auctionHash: auctionHash.base64,
        auctionHashBase58: auctionHash.base58,
        bundleHash: bundleHash.base64,
        bundleHashBase58: bundleHash.base58,
        bundleVersion: toNumber(data['bundleVersion']),
        claimDeadlineSlot: toNumber(data['claimDeadlineSlot']),
        clearingPricePerOutputToken: toNumber(data['clearingPricePerOutputToken']),
        coordinator: toStringValue(data['coordinator']),
        escrowLamports: toNumber(data['escrowLamports']),
        ...(fluxAward ? { fluxAward } : {}),
        headerFlags,
        layoutVersion,
        ...(lifecycle ? { lifecycle } : {}),
        maxOutputTokens: toNumber(data['maxOutputTokens']),
        ordinaryPayoutPending: toNumber(data['ordinaryPayoutPending']) !== 0,
        paidDisputeBondBps: toNumber(data['paidDisputeBondBps']),
        postedOutputTokens: toNumber(data['postedOutputTokens']),
        ...(pricing ? { pricing } : {}),
        quorumVerifierBitmap,
        quorumVerifierIndexes: bitmapIndexes(quorumVerifierBitmap),
        refundRetentionStarted: (headerFlags & REFUND_RETENTION_STARTED_FLAG) !== 0,
        requesterRefundRecipient: toStringValue(data['requesterRefundRecipient']),
        ...(reserved ? { reserved } : {}),
        resultDeadlineSlot: toNumber(data['resultDeadlineSlot']),
        resultHash: resultHash.base64,
        resultHashBase58: resultHash.base58,
        rewardTier: decodeRequestTier(toNumber(data['rewardTier'])),
        selectedVerifierIndexes: nonDefaultPubkeyIndexes(selectedVerifiers),
        selectedVerifiers,
        settlementDeadlineSlot: toNumber(data['settlementDeadlineSlot']),
        ...(small ? { smallMint: small } : {}),
        status: decodeBundleStatus(toNumber(data['status'])),
        totalInputTokens: toNumber(data['totalInputTokens']),
        verificationDeadlineSlot: toNumber(data['verificationDeadlineSlot']),
        verificationHash: verificationHash.base64,
        verificationHashBase58: verificationHash.base58,
        verifierPageCount: toNumber(data['verifierPageCount']),
        verifierRewardClaimedBitmap,
        verifierRewardClaimedIndexes: bitmapIndexes(verifierRewardClaimedBitmap),
        verifierRewardRemaining: toNumberArray(data['verifierRewardRemaining']),
        winnerNodePubkey: toStringValue(data['winnerNodePubkey']),
        winnerPayoutLamports: toNumber(data['winnerPayoutLamports']),
        winnerRewardClaimed: toNumber(data['winnerRewardClaimed']) !== 0,
        winnerVoteAccount: toStringValue(data['winnerVoteAccount']),
    };
}

function normalizeBundleEscrowReserved(raw: Record<string, unknown>): BundleEscrowReservedInfo {
    return {
        maxAuctionCreditsPerUpdate: toNumber(raw['maxAuctionCreditsPerUpdate']),
        missedVerificationDisputeWindowSlots: toNumber(raw['missedVerificationDisputeWindowSlots']),
        paidVerificationDisputeBondLamports: toNumber(raw['paidVerificationDisputeBondLamports']),
        paidVerificationDisputeWindowSlots: toNumber(raw['paidVerificationDisputeWindowSlots']),
        provisionalChallengeDeadlineSlot: toNumber(raw['provisionalChallengeDeadlineSlot']),
        replacementVerificationWindowSlots: toNumber(raw['replacementVerificationWindowSlots']),
        verifierCount: toNumber(raw['verifierCount']),
        verifierQuorum: toNumber(raw['verifierQuorum']),
        verifierSelectionEpoch: toNumber(raw['verifierSelectionEpoch']),
        verifierSelectionPending: toNumber(raw['verifierSelectionPending']) !== 0,
        verifierSelectionPhase: decodeSelectionPhase(toNumber(raw['verifierSelectionPhase'])),
        verifierSelectionSlot: toNumber(raw['verifierSelectionSlot']),
        winnerAuctionCredits: toNumber(raw['winnerAuctionCredits']),
    };
}

function normalizeBundleEscrowLifecycle(raw: Record<string, unknown>): BundleEscrowLifecycleV4Info {
    const disputeBytes = decodeCodamaBytes(raw['disputeRoundBytes']);
    let preReplayDisputeRound = 0;
    let replayDisputeRound = 0;
    let replayLaneFlag = 0;
    if (disputeBytes && disputeBytes.byteLength >= 6) {
        const view = new DataView(disputeBytes.buffer, disputeBytes.byteOffset, disputeBytes.byteLength);
        preReplayDisputeRound = view.getUint32(0, true);
        replayLaneFlag = disputeBytes[0] ?? 0;
        replayDisputeRound = view.getUint32(2, true);
    }

    return {
        allocatedPageBitmap: toNumber(raw['allocatedPageBitmap']),
        expectedPageCount: toNumber(raw['expectedPageCount']),
        preReplayDisputeRound,
        replayDisputeRound,
        replayLaneFlag,
        smallCreditAmount: toNumber(raw['smallCreditAmount']),
        smallCreditMint: toStringValue(raw['smallCreditMint']),
    };
}

function normalizeBundleEscrowPricing(raw: Record<string, unknown>): BundleEscrowPricingV4Info {
    const commitment = decodeHashField(raw['pricingCommitment']);
    return {
        pricingCommitment: commitment.base64,
        pricingCommitmentBase58: commitment.base58,
        pricingPostedPageBitmap: toNumber(raw['pricingPostedPageBitmap']),
        pricingSealed: toNumber(raw['pricingSealed']) !== 0,
    };
}

function normalizeFluxEscrowAward(raw: Record<string, unknown>): FluxEscrowAwardInfo {
    return {
        claimed: toNumber(raw['claimed']) !== 0,
        hasFluxPricing: toNumber(raw['hasFluxPricing']) !== 0,
        lamports: toNumber(raw['lamports']),
        microLamports: toNumber(raw['microLamports']),
    };
}

function normalizeBundleVerifierPage(
    layoutVersion: string,
    raw: Record<string, unknown>,
): BundleVerifierPageV2Info | undefined {
    const data = isRecord(raw['data']) ? raw['data'] : undefined;
    if (!data) {
        return undefined;
    }

    const rawEntries = Array.isArray(data['entries']) ? data['entries'] : [];
    const entryCount = Math.min(toNumber(data['entryCount']), rawEntries.length);
    const entries: BundleVerifierPageV2Entry[] = [];
    for (let index = 0; index < entryCount; index += 1) {
        const entry = rawEntries[index];
        if (!isRecord(entry)) continue;
        const claimedBitmap = toNumber(entry['verifierClaimedBitmap']);
        entries.push({
            acceptedOutputTokens: toNumber(entry['acceptedOutputTokens']),
            assignedVerifiersTokenRanges: toNumberArray(entry['assignedVerifiersTokenRanges']),
            jobId: toStringValue(entry['jobId']),
            postedOutputTokens: toNumber(entry['postedOutputTokens']),
            verdict: decodeVerdict(toNumber(entry['verdict'])),
            verifierClaimedBitmap: claimedBitmap,
            verifierClaimedIndexes: bitmapIndexes(claimedBitmap),
            verifierRewardTokens: toNumberArray(entry['verifierRewardTokens']),
        });
    }

    const smallInputTokens = isRecord(raw['small']) ? toNumberArray(raw['small']['inputTokens']) : undefined;
    const lifecycle = isRecord(raw['lifecycle']) ? normalizeVerifierPageLifecycle(raw['lifecycle']) : undefined;
    const pricing = isRecord(raw['pricing']) ? normalizeVerifierPagePricing(raw['pricing']) : undefined;
    const fluxPricing = isRecord(raw['fluxPricing']) ? normalizeFluxPagePricing(raw['fluxPricing']) : undefined;

    return {
        bundleEscrow: toStringValue(data['bundleEscrow']),
        entries,
        entryCount,
        ...(fluxPricing ? { fluxPricing } : {}),
        ...(smallInputTokens ? { inputTokens: smallInputTokens } : {}),
        layoutVersion,
        ...(lifecycle ? { lifecycle } : {}),
        pageIndex: toNumber(data['pageIndex']),
        ...(pricing ? { pricing } : {}),
    };
}

function normalizeVerifierPageLifecycle(raw: Record<string, unknown>): BundleVerifierPageLifecycleV4Info {
    return {
        funder: toStringValue(raw['funder']),
        inputTokens: toNumberArray(raw['inputTokens']),
        settlementDeadlineSlot: toNumber(raw['settlementDeadlineSlot']),
    };
}

function normalizeVerifierPagePricing(raw: Record<string, unknown>): BundleVerifierPagePricingV4Info {
    const rawEntries = Array.isArray(raw['pricingEntries']) ? raw['pricingEntries'] : [];
    const pricingEntryCount = Math.min(toNumber(raw['pricingEntryCount']), rawEntries.length);
    const pricingEntries: BundleJobPricingV4Entry[] = [];
    for (let index = 0; index < pricingEntryCount; index += 1) {
        const entry = rawEntries[index];
        if (!isRecord(entry)) continue;
        pricingEntries.push({
            jobId: toStringValue(entry['jobId']),
            maxOutputTokens: toNumber(entry['maxOutputTokens']),
            pricePerOutputToken: toNumber(entry['pricePerOutputToken']),
        });
    }
    return {
        pricingEntries,
        pricingEntryCount,
    };
}

function normalizeFluxPagePricing(raw: Record<string, unknown>): FluxPagePricingInfo {
    return {
        jobBitmap: toNumber(raw['jobBitmap']),
        microLamports: toNumberArray(raw['microLamports']),
    };
}

function normalizeConfigPolicyV2(
    raw: Record<string, unknown>,
    address: string | undefined,
): ConfigPolicyV2Info | undefined {
    if (address !== undefined && address !== AUCTION_CONFIG_POLICY_V2_PDA) {
        return undefined;
    }
    const bump = toNumber(raw['bump'], -1);
    if (bump < 0 || bump > 255) {
        return undefined;
    }

    const adminAuthorities = toStringArray(raw['adminAuthorities']);
    const serviceAuthorities = toStringArray(raw['serviceAuthorities']);
    const rawTierConfigs = Array.isArray(raw['tierConfigs']) ? raw['tierConfigs'] : [];
    const tierConfigs: Record<string, AuctionTierConfig> = {};

    for (const [index, tierName] of CONFIG_POLICY_TIER_ORDER.entries()) {
        const cfg = rawTierConfigs[index];
        if (!isRecord(cfg)) continue;
        tierConfigs[tierName] = {
            activeAuctionDuration: toNumber(cfg['activeAuctionDuration']),
            auctionCreditsMultiplier: toNumber(cfg['auctionCreditsMultiplier']),
            bidCommitmentAmountMultiplier: toNumber(cfg['bidCommitmentAmountMultiplier']),
            bidRevealDuration: toNumber(cfg['bidRevealDuration']),
            bundleDuration: toNumber(cfg['bundleDuration']),
            claimWindowSlots: toNumber(cfg['claimWindowSlots']),
            jobSubmissionDurationSlots: toNumber(cfg['jobSubmissionDurationSlots']),
            maxContextLengthTokens: toNumber(cfg['maxContextLengthTokens']),
            requestsPerBundle: toNumber(cfg['requestsPerBundle']),
            resultWindowSlots: toNumber(cfg['resultWindowSlots']),
            settlementWindowSlots: toNumber(cfg['settlementWindowSlots']),
            verificationWindowSlots: toNumber(cfg['verificationWindowSlots']),
        };
    }

    return {
        adminAuthorities,
        adminAuthorityIndexes: nonDefaultPubkeyIndexes(adminAuthorities),
        bump,
        disputeVerificationWindowSlots: toNumber(raw['disputeVerificationWindowSlots']),
        maxAuctionCreditsPerUpdate: toNumber(raw['maxAuctionCreditsPerUpdate']),
        minimumBundleAuctionPairs: toNumber(raw['minimumBundleAuctionPairs']),
        missedVerificationDisputeWindowSlots: toNumber(raw['missedVerificationDisputeWindowSlots']),
        paidVerificationDisputeBondLamports: toNumber(raw['paidVerificationDisputeBondLamports']),
        paidVerificationDisputeWindowSlots: toNumber(raw['paidVerificationDisputeWindowSlots']),
        policyFlags: decodePolicyFlags(raw['policyFlags']),
        serviceAuthorities,
        serviceAuthorityIndexes: nonDefaultPubkeyIndexes(serviceAuthorities),
        smallCreditEnabled: toNumber(raw['smallCreditEnabled']) !== 0,
        smallCreditMint: toStringValue(raw['smallCreditMint']),
        smallCreditSlashAuthority: toStringValue(raw['smallCreditSlashAuthority']),
        smallCreditSlashSequence: toNumber(raw['smallCreditSlashSequence']),
        tierConfigs,
        v2AccountLayoutVersion: decodeConfigLayoutVersion(toNumber(raw['v2AccountLayoutVersion'])),
        v2VerifierQuorum: toNumber(raw['v2VerifierQuorum']),
        v2VerifiersPerAuction: toNumber(raw['v2VerifiersPerAuction']),
    };
}

function normalizeBundleVerificationDispute(
    layoutVersion: string,
    raw: Record<string, unknown>,
): BundleVerificationDisputeInfo | undefined {
    const data = isRecord(raw['data']) ? raw['data'] : undefined;
    if (!data) {
        return undefined;
    }

    const evidence = isRecord(raw['evidence']) ? normalizeBundleDisputeEvidence(raw['evidence']) : undefined;

    return {
        bondLamports: toNumber(data['bondLamports']),
        bondRefundRecipient: toStringValue(data['bondRefundRecipient']),
        bump: toNumber(data['bump']),
        bundleEscrow: toStringValue(data['bundleEscrow']),
        ...(evidence ? { evidence } : {}),
        kind: decodeDisputeKind(toNumber(data['kind'])),
        layoutVersion,
        originalVerdict: decodeVerdict(toNumber(data['originalVerdict'])),
        replacementDeadlineSlot: toNumber(data['replacementDeadlineSlot']),
        replacementVerifierCount: toNumber(data['replacementVerifierCount']),
        replacementVerifierQuorum: toNumber(data['replacementVerifierQuorum']),
        replacementVerifiers: toStringArray(data['replacementVerifiers']),
    };
}

function normalizeBundleDisputeEvidence(raw: Record<string, unknown>): BundleDisputeEvidenceV4Info {
    const verificationHash = decodeHashField(raw['verificationHash']);
    const rawPageHashes = Array.isArray(raw['pageHashes']) ? raw['pageHashes'] : [];
    const pageHashes: string[] = [];
    const pageHashesBase58: string[] = [];
    for (const item of rawPageHashes) {
        const decoded = decodeHashField(item);
        pageHashes.push(decoded.base64);
        pageHashesBase58.push(decoded.base58);
    }

    return {
        authorized: toNumber(raw['authorized']) !== 0,
        bondDisposition: decodeBondDisposition(toNumber(raw['bondDisposition'])),
        disputeRound: toNumber(raw['disputeRound']),
        pageHashes,
        pageHashesBase58,
        verificationHash: verificationHash.base64,
        verificationHashBase58: verificationHash.base58,
    };
}

function normalizeMinerFluxBalance(raw: Record<string, unknown>): MinerFluxBalanceInfo {
    return {
        amb: toNumber(raw['amb']),
        lamports: toNumber(raw['lamports']),
        microLamports: toNumber(raw['microLamports']),
    };
}

function normalizeReplayAnchorV1(raw: Record<string, unknown>): ReplayAnchorV1Info {
    const engine = decodeHashField(raw['engine']);
    const rawRecent = Array.isArray(raw['recent']) ? raw['recent'] : [];
    const recent: ReplayAnchorEntryV1Info[] = [];
    for (const item of rawRecent) {
        if (!isRecord(item)) continue;
        const commit = decodeHashField(item['commitSha256']);
        recent.push({
            commitSha256: commit.base64,
            commitSha256Base58: commit.base58,
            slot: toNumber(item['slot']),
            spanId: toNumber(item['spanId']),
        });
    }

    return {
        anchorCount: toNumber(raw['anchorCount']),
        bump: toNumber(raw['bump']),
        engine: engine.base64,
        engineBase58: engine.base58,
        firstSpanId: toNumber(raw['firstSpanId']),
        minerNode: toStringValue(raw['minerNode']),
        recent,
    };
}

function normalizeReplayClassRemovalV1(raw: Record<string, unknown>): ReplayClassRemovalV1Info | undefined {
    const removalSeq = toNumber(raw['removalSeq']);
    if (removalSeq <= 0) {
        return undefined;
    }
    return { removalSeq };
}

/**
 * Legacy V1 `Config` (`auction-api/src/state/config.rs`) is omitted from the V2 Codama IDL
 * but still exists on Kalgan at the canonical `["global_config"]` PDA (`48` bytes).
 * Layout: `update_authority: [u8; 32]` | `minimum_bundle_auction_pairs: u64 LE` | `bump: u64 LE`.
 */
function decodeLegacyConfigAccount(
    data: ReadonlyUint8Array,
    address: string | undefined,
): { info: LegacyConfigInfo; type: 'legacyConfig' } | undefined {
    if (data.byteLength !== LEGACY_CONFIG_BYTE_LENGTH) {
        return undefined;
    }
    if (address !== undefined && address !== AUCTION_LEGACY_CONFIG_PDA) {
        return undefined;
    }

    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const minimumBundleAuctionPairs = toSafeNumber(view.getBigUint64(32, true));
    const bump = view.getBigUint64(40, true);
    if (minimumBundleAuctionPairs === undefined || bump > 255n) {
        return undefined;
    }

    return {
        info: {
            bump: Number(bump),
            minimumBundleAuctionPairs,
            updateAuthority: encodePubkeyBytes(data.subarray(0, 32)),
        },
        type: 'legacyConfig',
    };
}
