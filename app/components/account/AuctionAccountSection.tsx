import { AccountAddressRow, AccountBalanceRow, AccountHeader } from '@components/common/Account';
import { Address } from '@components/common/Address';
import { AuctionJobId } from '@components/common/AuctionJobId';
import { ErrorCard } from '@components/common/ErrorCard';
import { LoadingCard } from '@components/common/LoadingCard';
import { Slot } from '@components/common/Slot';
import { TableCardBody } from '@components/common/TableCardBody';
import { VerifierBitmap } from '@components/common/VerifierBitmap';
import { Badge } from '@components/shared/ui/badge';
import { type Account, useAccountInfos, useFetchAccountInfo } from '@providers/accounts';
import { FetchStatus } from '@providers/cache';
import { PublicKey } from '@solana/web3.js';
import { findBundleVerifierPageV2 } from '@utils/auction-v2';
import { camelToTitleCase, snakeToTitleCase } from '@utils/index';
import type {
    AuctionAccount,
    AuctionEnum,
    AuctionTierConfig,
    BundleEscrowV2Info,
    BundleJobPricingV4Entry,
    BundleVerificationDisputeInfo,
    BundleVerifierPageV2Entry,
    BundleVerifierPageV2Info,
    ConfigPolicyV2Info,
    FluxPagePricingInfo,
    LegacyConfigInfo,
    MinerFluxBalanceInfo,
    ReplayAnchorEntryV1Info,
    ReplayAnchorV1Info,
    ReplayClassRemovalV1Info,
} from '@validators/accounts/auction';
import React from 'react';

import { Card, CardHeader, CardTitle } from '@/app/shared/ui/Card';
import { BaseTable } from '@/app/shared/ui/Table';

const DEFAULT_PUBKEY = '11111111111111111111111111111111';
const ZERO_HASH_BASE64 = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const BUNDLE_STATUS = {
    awarded: 1,
    disputed: 8,
    expired: 5,
    insufficientEligibleVerifiers: 9,
    open: 0,
    provisionalRejected: 7,
    provisionalVerified: 6,
    resultPosted: 2,
};
const MAX_BUNDLE_VERIFIER_PAGES = 3;

export function AuctionAccountSection({
    account,
    auctionAccount,
}: {
    account: Account;
    auctionAccount: AuctionAccount;
}) {
    switch (auctionAccount.type) {
        case 'bundleEscrowV2':
            return <BundleEscrowCard account={account} info={auctionAccount.info as BundleEscrowV2Info} />;
        case 'bundleVerifierPageV2':
            return <BundleVerifierPageCard account={account} info={auctionAccount.info as BundleVerifierPageV2Info} />;
        case 'configPolicyV2':
            return <ConfigPolicyCard account={account} info={auctionAccount.info as ConfigPolicyV2Info} />;
        case 'legacyConfig':
            return <LegacyConfigCard account={account} info={auctionAccount.info as LegacyConfigInfo} />;
        case 'bundleVerificationDispute':
            return (
                <BundleVerificationDisputeCard
                    account={account}
                    info={auctionAccount.info as BundleVerificationDisputeInfo}
                />
            );
        case 'minerFluxBalance':
            return <MinerFluxBalanceCard account={account} info={auctionAccount.info as MinerFluxBalanceInfo} />;
        case 'replayAnchorV1':
            return <ReplayAnchorCard account={account} info={auctionAccount.info as ReplayAnchorV1Info} />;
        case 'replayClassRemovalV1':
            return <ReplayClassRemovalCard account={account} info={auctionAccount.info as ReplayClassRemovalV1Info} />;
    }
}

function BundleEscrowCard({ account, info }: { account: Account; info: BundleEscrowV2Info }) {
    const refresh = useFetchAccountInfo();
    const statusValue = info.status?.value;
    const probeAllPages =
        statusValue === BUNDLE_STATUS.resultPosted ||
        statusValue === BUNDLE_STATUS.expired ||
        statusValue === BUNDLE_STATUS.provisionalVerified ||
        statusValue === BUNDLE_STATUS.provisionalRejected ||
        statusValue === BUNDLE_STATUS.disputed;
    const basePageCount = probeAllPages ? MAX_BUNDLE_VERIFIER_PAGES : info.verifierPageCount;
    const pageCount = Math.min(
        MAX_BUNDLE_VERIFIER_PAGES,
        Math.max(basePageCount, info.lifecycle?.expectedPageCount ?? 0),
    );
    const pageAddresses = React.useMemo(
        () => Array.from({ length: pageCount }, (_, index) => findBundleVerifierPageV2(account.pubkey, index)),
        [account.pubkey, pageCount],
    );
    const pageEntries = useAccountInfos(pageAddresses.map(address => address.toBase58()));
    const refreshAll = React.useCallback(() => {
        refresh(account.pubkey, 'parsed');
        pageAddresses.forEach(address => refresh(address, 'parsed'));
    }, [account.pubkey, pageAddresses, refresh]);

    React.useEffect(() => {
        pageAddresses.forEach(address => refresh(address, 'parsed'));
    }, [pageAddresses, refresh]);

    const verifierPages: { account: Account; info: BundleVerifierPageV2Info }[] = [];
    for (const entry of pageEntries) {
        if (entry?.status !== FetchStatus.Fetched || !entry.data) continue;
        const parsed = entry.data.data.parsed;
        if (parsed?.program !== 'auction' || parsed.parsed.type !== 'bundleVerifierPageV2') continue;
        verifierPages.push({ account: entry.data, info: parsed.parsed.info as BundleVerifierPageV2Info });
    }
    const pageFetchFailed = pageEntries.some(entry => entry?.status === FetchStatus.FetchFailed);
    const pageFetchPending = pageEntries.some(entry => !entry || entry.status === FetchStatus.Fetching);
    let verifierPagesContent: React.ReactNode;
    if (pageAddresses.length === 0) {
        verifierPagesContent = undefined;
    } else if (pageFetchFailed) {
        verifierPagesContent = <ErrorCard text="Failed to load verifier pages" retry={refreshAll} />;
    } else if (pageFetchPending) {
        verifierPagesContent = <LoadingCard message="Loading verifier pages" />;
    } else if (verifierPages.length > 0) {
        verifierPagesContent = verifierPages.map(page => (
            <BundleVerifierPageCard
                key={page.account.pubkey.toBase58()}
                account={page.account}
                info={page.info}
                onRefresh={refreshAll}
            />
        ));
    } else {
        verifierPagesContent = (
            <div className="card">
                <div className="card-body text-center text-muted">Verifier pages have not been posted yet.</div>
            </div>
        );
    }

    return (
        <>
            <div className="card">
                <AccountHeader
                    title={`Auction Bundle Escrow ${formatVersionLabel(info.layoutVersion, 'V2')}`}
                    analyticsSection="auction_bundle_escrow_section"
                    refresh={refreshAll}
                />

                <AccountAddressRow account={account} />
                <AccountBalanceRow account={account} />
                <TableCardBody>
                    <TextRow label="Layout Version" value={info.layoutVersion} />
                    <EnumRow label="Status" value={info.status} />
                    <EnumRow label="Reward Tier" value={info.rewardTier} />
                    <AddressRow label="Coordinator" value={info.coordinator} />
                    <AddressRow label="Requester Refund Recipient" value={info.requesterRefundRecipient} />
                    <TextRow label="Bundle Version" value={info.bundleVersion} />
                    <HashRow label="Bundle Hash" base58={info.bundleHashBase58} base64={info.bundleHash} />
                    <TextRow label="Total Input Tokens" value={info.totalInputTokens} />
                    <TextRow label="Max Output Tokens" value={info.maxOutputTokens} />
                    <TextRow label="Escrow Lamports" value={info.escrowLamports} />
                    <AddressRow label="Winner Node Pubkey" value={info.winnerNodePubkey} />
                    <AddressRow label="Winner Vote Account" value={info.winnerVoteAccount} />
                    <TextRow label="Clearing Price Per Output Token" value={info.clearingPricePerOutputToken} />
                    <tr>
                        <td>Selected Verifiers</td>
                        <td className="text-lg-end">
                            <PubkeyList values={info.selectedVerifiers} indexes={info.selectedVerifierIndexes} />
                        </td>
                    </tr>
                    <HashRow
                        label="Auction Hash"
                        base58={info.auctionHashBase58}
                        base64={info.auctionHash}
                        placeholder={lifecycleHashPlaceholder(info, 'auction')}
                    />
                    <HashRow
                        label="Result Hash"
                        base58={info.resultHashBase58}
                        base64={info.resultHash}
                        placeholder={lifecycleHashPlaceholder(info, 'result')}
                    />
                    <HashRow
                        label="Verification Hash"
                        base58={info.verificationHashBase58}
                        base64={info.verificationHash}
                        placeholder={lifecycleHashPlaceholder(info, 'verification')}
                    />
                    <TextRow label="Posted Output Tokens" value={info.postedOutputTokens} />
                    <TextRow label="Accepted Output Tokens" value={info.acceptedOutputTokens} />
                    <TextRow label="Winner Payout Lamports" value={info.winnerPayoutLamports} />
                    <SlotRow label="Settlement Deadline Slot" value={info.settlementDeadlineSlot} />
                    <SlotRow label="Result Deadline Slot" value={info.resultDeadlineSlot} />
                    <SlotRow label="Verification Deadline Slot" value={info.verificationDeadlineSlot} />
                    <SlotRow label="Claim Deadline Slot" value={info.claimDeadlineSlot} />
                    <TextRow label="Winner Reward Claimed" value={info.winnerRewardClaimed ? 'Yes' : 'No'} />
                    <BitmapRow label="Verifier Reward Claimed Bitmap" value={info.verifierRewardClaimedBitmap} />
                    <BitmapRow label="Quorum Verifier Bitmap" value={info.quorumVerifierBitmap} />
                    <TextRow label="Verifier Page Count" value={info.verifierPageCount} />
                    <ArrayRow label="Verifier Reward Remaining" values={info.verifierRewardRemaining} />
                    {info.refundRetentionStarted ? <TextRow label="Refund Retention Started" value="Yes" /> : undefined}
                    {info.ordinaryPayoutPending ? <TextRow label="Ordinary Payout Pending" value="Yes" /> : undefined}
                    {info.paidDisputeBondBps ? (
                        <TextRow label="Paid Dispute Bond (bps)" value={info.paidDisputeBondBps} />
                    ) : undefined}
                    {info.smallMint ? <AddressRow label="Small Credit Mint" value={info.smallMint} /> : undefined}
                    {info.reserved ? (
                        <>
                            {info.reserved.verifierSelectionSlot > 0 ? (
                                <SlotRow label="Verifier Selection Slot" value={info.reserved.verifierSelectionSlot} />
                            ) : undefined}
                            {info.reserved.verifierCount > 0 || info.reserved.verifierQuorum > 0 ? (
                                <TextRow
                                    label="Verifier Count / Quorum"
                                    value={`${info.reserved.verifierCount} / ${info.reserved.verifierQuorum}`}
                                />
                            ) : undefined}
                            {info.reserved.provisionalChallengeDeadlineSlot > 0 ? (
                                <SlotRow
                                    label="Provisional Challenge Deadline Slot"
                                    value={info.reserved.provisionalChallengeDeadlineSlot}
                                />
                            ) : undefined}
                            {info.reserved.winnerAuctionCredits > 0 ? (
                                <TextRow label="Winner Auction Credits" value={info.reserved.winnerAuctionCredits} />
                            ) : undefined}
                        </>
                    ) : undefined}
                    {info.lifecycle ? (
                        <>
                            <TextRow label="Expected Page Count" value={info.lifecycle.expectedPageCount} />
                            <BitmapRow label="Allocated Page Bitmap" value={info.lifecycle.allocatedPageBitmap} />
                            {info.lifecycle.preReplayDisputeRound > 0 || info.lifecycle.replayDisputeRound > 0 ? (
                                <>
                                    <TextRow
                                        label="Dispute Round (Pre-Replay)"
                                        value={info.lifecycle.preReplayDisputeRound}
                                    />
                                    <TextRow label="Dispute Round (Replay)" value={info.lifecycle.replayDisputeRound} />
                                </>
                            ) : undefined}
                            {toPubkey(info.lifecycle.smallCreditMint) ? (
                                <>
                                    <AddressRow label="Small Credit Mint" value={info.lifecycle.smallCreditMint} />
                                    <TextRow label="Small Credit Amount" value={info.lifecycle.smallCreditAmount} />
                                </>
                            ) : undefined}
                        </>
                    ) : undefined}
                    {info.pricing ? (
                        <>
                            <TextRow label="Pricing Sealed" value={info.pricing.pricingSealed ? 'Yes' : 'No'} />
                            <BitmapRow
                                label="Pricing Posted Page Bitmap"
                                value={info.pricing.pricingPostedPageBitmap}
                            />
                            {!isZeroHash(info.pricing.pricingCommitmentBase58, info.pricing.pricingCommitment) ? (
                                <HashRow
                                    label="Pricing Commitment"
                                    base58={info.pricing.pricingCommitmentBase58}
                                    base64={info.pricing.pricingCommitment}
                                />
                            ) : undefined}
                        </>
                    ) : undefined}
                    {info.fluxAward ? (
                        <>
                            <TextRow label="Has Flux Pricing" value={info.fluxAward.hasFluxPricing ? 'Yes' : 'No'} />
                            <TextRow label="Flux Award Lamports" value={info.fluxAward.lamports} />
                            <TextRow label="Flux Award Micro-Lamports" value={info.fluxAward.microLamports} />
                            <TextRow label="Flux Award Claimed" value={info.fluxAward.claimed ? 'Yes' : 'No'} />
                        </>
                    ) : undefined}
                </TableCardBody>
            </div>
            {verifierPagesContent}
        </>
    );
}

function BundleVerifierPageCard({
    account,
    info,
    onRefresh,
}: {
    account: Account;
    info: BundleVerifierPageV2Info;
    onRefresh?: () => void;
}) {
    const refresh = useFetchAccountInfo();
    return (
        <>
            <div className="card">
                <AccountHeader
                    title={`Auction Verifier Page ${formatVersionLabel(info.layoutVersion, 'V2')}`}
                    analyticsSection="auction_verifier_page_section"
                    refresh={onRefresh ?? (() => refresh(account.pubkey, 'parsed'))}
                />

                <AccountAddressRow account={account} />
                <AccountBalanceRow account={account} />
                <TableCardBody>
                    <TextRow label="Layout Version" value={info.layoutVersion} />
                    <AddressRow label="Bundle Escrow" value={info.bundleEscrow} />
                    <TextRow label="Page Index" value={info.pageIndex} />
                    <TextRow label="Entry Count" value={info.entryCount} />
                    {info.lifecycle ? (
                        <>
                            <AddressRow label="Page Funder" value={info.lifecycle.funder} />
                            <SlotRow label="Settlement Deadline Slot" value={info.lifecycle.settlementDeadlineSlot} />
                        </>
                    ) : undefined}
                    {info.pricing ? (
                        <TextRow label="Pricing Entry Count" value={info.pricing.pricingEntryCount} />
                    ) : undefined}
                    {info.fluxPricing ? (
                        <BitmapRow label="Flux Pricing Job Bitmap" value={info.fluxPricing.jobBitmap} />
                    ) : undefined}
                </TableCardBody>
            </div>
            <VerifierEntriesCard entries={info.entries} />
            {info.pricing && info.pricing.pricingEntries.length > 0 ? (
                <PricingEntriesCard entries={info.pricing.pricingEntries} fluxPricing={info.fluxPricing} />
            ) : undefined}
        </>
    );
}

function ConfigPolicyCard({ account, info }: { account: Account; info: ConfigPolicyV2Info }) {
    const refresh = useFetchAccountInfo();
    return (
        <>
            <div className="card">
                <AccountHeader
                    title="Auction Config Policy V2"
                    analyticsSection="auction_config_policy_section"
                    refresh={() => refresh(account.pubkey, 'parsed')}
                />

                <AccountAddressRow account={account} />
                <AccountBalanceRow account={account} />
                <TableCardBody>
                    <TextRow label="Bump" value={info.bump} />
                    <TextRow label="Minimum Bundle Auction Pairs" value={info.minimumBundleAuctionPairs} />
                    <TextRow label="Policy Flag Bits" value={info.policyFlags?.bits} />
                    <ArrayRow label="Policy Flags" values={info.policyFlags?.names} />
                    <TextRow label="Max Auction Credits Per Update" value={info.maxAuctionCreditsPerUpdate} />
                    <TextRow label="V2 Verifiers Per Auction" value={info.v2VerifiersPerAuction} />
                    <TextRow label="V2 Verifier Quorum" value={info.v2VerifierQuorum} />
                    <TextRow label="V2 Account Layout Version" value={layoutVersionText(info.v2AccountLayoutVersion)} />
                    {info.missedVerificationDisputeWindowSlots !== undefined ? (
                        <TextRow
                            label="Missed Verification Dispute Window (Slots)"
                            value={info.missedVerificationDisputeWindowSlots}
                        />
                    ) : undefined}
                    {info.disputeVerificationWindowSlots !== undefined ? (
                        <TextRow
                            label="Dispute Verification Window (Slots)"
                            value={info.disputeVerificationWindowSlots}
                        />
                    ) : undefined}
                    {info.paidVerificationDisputeWindowSlots !== undefined ? (
                        <TextRow
                            label="Paid Verification Dispute Window (Slots)"
                            value={info.paidVerificationDisputeWindowSlots}
                        />
                    ) : undefined}
                    {info.paidVerificationDisputeBondLamports !== undefined ? (
                        <TextRow
                            label="Paid Verification Dispute Bond (Lamports)"
                            value={info.paidVerificationDisputeBondLamports}
                        />
                    ) : undefined}
                    {info.smallCreditEnabled !== undefined ? (
                        <TextRow label="Small Credit Enabled" value={info.smallCreditEnabled ? 'Yes' : 'No'} />
                    ) : undefined}
                    {toPubkey(info.smallCreditMint) ? (
                        <AddressRow label="Small Credit Mint" value={info.smallCreditMint} />
                    ) : undefined}
                    {toPubkey(info.smallCreditSlashAuthority) ? (
                        <AddressRow label="Small Credit Slash Authority" value={info.smallCreditSlashAuthority} />
                    ) : undefined}
                    {info.smallCreditSlashSequence !== undefined && info.smallCreditSlashSequence > 0 ? (
                        <TextRow label="Small Credit Slash Sequence" value={info.smallCreditSlashSequence} />
                    ) : undefined}
                    <tr>
                        <td>Admin Authorities</td>
                        <td className="text-lg-end">
                            <PubkeyList values={info.adminAuthorities} indexes={info.adminAuthorityIndexes} />
                        </td>
                    </tr>
                    <tr>
                        <td>Service Authorities</td>
                        <td className="text-lg-end">
                            <PubkeyList values={info.serviceAuthorities} indexes={info.serviceAuthorityIndexes} />
                        </td>
                    </tr>
                </TableCardBody>
            </div>
            <TierConfigCard configs={info.tierConfigs} />
        </>
    );
}

function LegacyConfigCard({ account, info }: { account: Account; info: LegacyConfigInfo }) {
    const refresh = useFetchAccountInfo();
    return (
        <div className="card">
            <AccountHeader
                title="Auction Legacy Config (V1)"
                analyticsSection="auction_legacy_config_section"
                refresh={() => refresh(account.pubkey, 'parsed')}
            />
            <AccountAddressRow account={account} />
            <AccountBalanceRow account={account} />
            <TableCardBody>
                <AddressRow label="Update Authority" value={info.updateAuthority} />
                <TextRow label="Minimum Bundle Auction Pairs" value={info.minimumBundleAuctionPairs} />
                <TextRow label="Bump" value={info.bump} />
            </TableCardBody>
        </div>
    );
}

function BundleVerificationDisputeCard({ account, info }: { account: Account; info: BundleVerificationDisputeInfo }) {
    const refresh = useFetchAccountInfo();
    return (
        <div className="card">
            <AccountHeader
                title={`Auction Verification Dispute ${formatVersionLabel(info.layoutVersion, 'V2')}`}
                analyticsSection="auction_verification_dispute_section"
                refresh={() => refresh(account.pubkey, 'parsed')}
            />
            <AccountAddressRow account={account} />
            <AccountBalanceRow account={account} />
            <TableCardBody>
                <TextRow label="Layout Version" value={info.layoutVersion} />
                <AddressRow label="Bundle Escrow" value={info.bundleEscrow} />
                <EnumRow label="Dispute Kind" value={info.kind} />
                <EnumRow label="Original Verdict" value={info.originalVerdict} />
                <TextRow label="Bump" value={info.bump} />
                <TextRow
                    label="Replacement Verifier Count / Quorum"
                    value={`${info.replacementVerifierCount} / ${info.replacementVerifierQuorum}`}
                />
                <tr>
                    <td>Replacement Verifiers</td>
                    <td className="text-lg-end">
                        <PubkeyList values={info.replacementVerifiers} />
                    </td>
                </tr>
                <SlotRow label="Replacement Deadline Slot" value={info.replacementDeadlineSlot} />
                <TextRow label="Bond Lamports" value={info.bondLamports} />
                <AddressRow label="Bond Refund Recipient" value={info.bondRefundRecipient} />
                {info.evidence ? (
                    <>
                        <TextRow label="Dispute Round" value={info.evidence.disputeRound} />
                        <TextRow label="Evidence Authorized" value={info.evidence.authorized ? 'Yes' : 'No'} />
                        <EnumRow label="Bond Disposition" value={info.evidence.bondDisposition} />
                        <HashRow
                            label="Evidence Verification Hash"
                            base58={info.evidence.verificationHashBase58}
                            base64={info.evidence.verificationHash}
                        />
                    </>
                ) : undefined}
            </TableCardBody>
        </div>
    );
}

function MinerFluxBalanceCard({ account, info }: { account: Account; info: MinerFluxBalanceInfo }) {
    const refresh = useFetchAccountInfo();
    return (
        <div className="card">
            <AccountHeader
                title="Auction Miner Flux Balance"
                analyticsSection="auction_miner_flux_balance_section"
                refresh={() => refresh(account.pubkey, 'parsed')}
            />
            <AccountAddressRow account={account} />
            <AccountBalanceRow account={account} />
            <TableCardBody>
                <TextRow label="AMB" value={info.amb} />
                <TextRow label="Lamports" value={info.lamports} />
                <TextRow label="Micro-Lamports" value={info.microLamports} />
            </TableCardBody>
        </div>
    );
}

function ReplayAnchorCard({ account, info }: { account: Account; info: ReplayAnchorV1Info }) {
    const refresh = useFetchAccountInfo();
    return (
        <>
            <div className="card">
                <AccountHeader
                    title="Auction Replay Anchor V1"
                    analyticsSection="auction_replay_anchor_section"
                    refresh={() => refresh(account.pubkey, 'parsed')}
                />
                <AccountAddressRow account={account} />
                <AccountBalanceRow account={account} />
                <TableCardBody>
                    <AddressRow label="Miner Node" value={info.minerNode} />
                    <HashRow label="Engine" base58={info.engineBase58} base64={info.engine} />
                    <TextRow label="First Span ID" value={info.firstSpanId} />
                    <TextRow label="Anchor Count" value={info.anchorCount} />
                    <TextRow label="Bump" value={info.bump} />
                </TableCardBody>
            </div>
            <ReplayAnchorEntriesCard entries={info.recent} />
        </>
    );
}

function ReplayAnchorEntriesCard({ entries }: { entries: ReplayAnchorEntryV1Info[] }) {
    const active = entries.filter(entry => entry.slot > 0 || entry.spanId > 0);
    return (
        <Card ui="dashkit">
            <CardHeader ui="dashkit">
                <CardTitle as="h3" ui="dashkit">
                    Recent Replay Anchors
                </CardTitle>
            </CardHeader>
            <BaseTable ui="dashkit" variant="card">
                <BaseTable.Head>
                    <BaseTable.Row>
                        <BaseTable.HeaderCell>Span ID</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>Slot</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>Commit SHA-256</BaseTable.HeaderCell>
                    </BaseTable.Row>
                </BaseTable.Head>
                <BaseTable.Body>
                    {active.length === 0 ? (
                        <BaseTable.Row>
                            <BaseTable.Cell colSpan={3} className="text-dark-muted-foreground">
                                No replay anchors recorded yet.
                            </BaseTable.Cell>
                        </BaseTable.Row>
                    ) : (
                        active.map((entry, index) => (
                            <BaseTable.Row key={`${entry.spanId}-${index}`}>
                                <BaseTable.Cell className="font-mono tabular-nums">
                                    {formatValue(entry.spanId)}
                                </BaseTable.Cell>
                                <BaseTable.Cell>
                                    <Slot slot={entry.slot} link />
                                </BaseTable.Cell>
                                <BaseTable.Cell className="font-mono text-xs">
                                    {entry.commitSha256Base58}
                                </BaseTable.Cell>
                            </BaseTable.Row>
                        ))
                    )}
                </BaseTable.Body>
            </BaseTable>
        </Card>
    );
}

function ReplayClassRemovalCard({ account, info }: { account: Account; info: ReplayClassRemovalV1Info }) {
    const refresh = useFetchAccountInfo();
    return (
        <div className="card">
            <AccountHeader
                title="Auction Replay Class Removal V1"
                analyticsSection="auction_replay_class_removal_section"
                refresh={() => refresh(account.pubkey, 'parsed')}
            />
            <AccountAddressRow account={account} />
            <AccountBalanceRow account={account} />
            <TableCardBody>
                <TextRow label="Removal Sequence" value={info.removalSeq} />
            </TableCardBody>
        </div>
    );
}

function VerifierEntriesCard({ entries }: { entries: BundleVerifierPageV2Entry[] }) {
    return (
        <Card ui="dashkit">
            <CardHeader ui="dashkit">
                <CardTitle as="h3" ui="dashkit">
                    Verifier Entries
                </CardTitle>
            </CardHeader>
            <BaseTable ui="dashkit" variant="card">
                <BaseTable.Head>
                    <BaseTable.Row>
                        <BaseTable.HeaderCell>Job IDs</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>
                            <span className="block text-right">Posted</span>
                        </BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>
                            <span className="block text-right">Accepted</span>
                        </BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>Verdict</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>Claimed</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>Verifier Allocation</BaseTable.HeaderCell>
                    </BaseTable.Row>
                </BaseTable.Head>
                <BaseTable.Body>
                    {entries.length === 0 ? (
                        <BaseTable.Row>
                            <BaseTable.Cell colSpan={6} className="text-dark-muted-foreground">
                                No verifier entries on this page.
                            </BaseTable.Cell>
                        </BaseTable.Row>
                    ) : (
                        entries.map((entry, index) => (
                            <BaseTable.Row key={`${entry.jobId}-${index}`}>
                                <BaseTable.Cell className="min-w-[22rem]">
                                    <AuctionJobId value={entry.jobId} />
                                </BaseTable.Cell>
                                <BaseTable.Cell className="text-right font-mono tabular-nums">
                                    {formatValue(entry.postedOutputTokens)}
                                </BaseTable.Cell>
                                <BaseTable.Cell className="text-right font-mono tabular-nums">
                                    {formatValue(entry.acceptedOutputTokens)}
                                </BaseTable.Cell>
                                <BaseTable.Cell>
                                    <EnumBadge value={entry.verdict} />
                                </BaseTable.Cell>
                                <BaseTable.Cell>
                                    <VerifierBitmap value={entry.verifierClaimedBitmap} />
                                </BaseTable.Cell>
                                <BaseTable.Cell>
                                    <VerifierRanges
                                        ranges={entry.assignedVerifiersTokenRanges}
                                        rewards={entry.verifierRewardTokens}
                                    />
                                </BaseTable.Cell>
                            </BaseTable.Row>
                        ))
                    )}
                </BaseTable.Body>
            </BaseTable>
        </Card>
    );
}

function PricingEntriesCard({
    entries,
    fluxPricing,
}: {
    entries: BundleJobPricingV4Entry[];
    fluxPricing?: FluxPagePricingInfo | undefined;
}) {
    return (
        <Card ui="dashkit">
            <CardHeader ui="dashkit">
                <CardTitle as="h3" ui="dashkit">
                    Pricing Entries
                </CardTitle>
            </CardHeader>
            <BaseTable ui="dashkit" variant="card">
                <BaseTable.Head>
                    <BaseTable.Row>
                        <BaseTable.HeaderCell>Job IDs</BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>
                            <span className="block text-right">Max Output Tokens</span>
                        </BaseTable.HeaderCell>
                        <BaseTable.HeaderCell>
                            <span className="block text-right">Price / Output Token</span>
                        </BaseTable.HeaderCell>
                        {fluxPricing ? (
                            <BaseTable.HeaderCell>
                                <span className="block text-right">Flux Micro-Lamports</span>
                            </BaseTable.HeaderCell>
                        ) : undefined}
                    </BaseTable.Row>
                </BaseTable.Head>
                <BaseTable.Body>
                    {entries.map((entry, index) => (
                        <BaseTable.Row key={`${entry.jobId}-${index}`}>
                            <BaseTable.Cell className="min-w-[22rem]">
                                <AuctionJobId value={entry.jobId} />
                            </BaseTable.Cell>
                            <BaseTable.Cell className="text-right font-mono tabular-nums">
                                {formatValue(entry.maxOutputTokens)}
                            </BaseTable.Cell>
                            <BaseTable.Cell className="text-right font-mono tabular-nums">
                                {formatValue(entry.pricePerOutputToken)}
                            </BaseTable.Cell>
                            {fluxPricing ? (
                                <BaseTable.Cell className="text-right font-mono tabular-nums">
                                    {(fluxPricing.jobBitmap & (1 << index)) !== 0
                                        ? formatValue(fluxPricing.microLamports.at(index) ?? 0)
                                        : '—'}
                                </BaseTable.Cell>
                            ) : undefined}
                        </BaseTable.Row>
                    ))}
                </BaseTable.Body>
            </BaseTable>
        </Card>
    );
}

function TierConfigCard({ configs }: { configs: Record<string, AuctionTierConfig> | undefined }) {
    const entries = Object.entries(configs ?? {});
    return (
        <div className="card">
            <div className="card-header">
                <h3 className="card-header-title">Tier Configs</h3>
            </div>
            <div className="table-responsive mb-0">
                <table className="table-sm card-table table">
                    <thead>
                        <tr>
                            <th className="text-muted">Tier</th>
                            <th className="text-muted">Requests</th>
                            <th className="text-muted">Context Tokens</th>
                            <th className="text-muted">Auction Credits</th>
                            <th className="text-muted">Windows</th>
                        </tr>
                    </thead>
                    <tbody className="list">
                        {entries.map(([tier, config]) => (
                            <tr key={tier}>
                                <td>{formatName(tier)}</td>
                                <td>{formatValue(config.requestsPerBundle)}</td>
                                <td>{formatValue(config.maxContextLengthTokens)}</td>
                                <td>{formatValue(config.auctionCreditsMultiplier)}</td>
                                <td>
                                    Bid {formatValue(config.bidRevealDuration)} / Active{' '}
                                    {formatValue(config.activeAuctionDuration)} / Bundle{' '}
                                    {formatValue(config.bundleDuration)} / Settlement{' '}
                                    {formatValue(config.settlementWindowSlots)} / Result{' '}
                                    {formatValue(config.resultWindowSlots)} / Verify{' '}
                                    {formatValue(config.verificationWindowSlots)} / Claim{' '}
                                    {formatValue(config.claimWindowSlots)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function TextRow({ label, value }: { label: string; value: unknown }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">{formatValue(value)}</td>
        </tr>
    );
}

function AddressRow({ label, value }: { label: string; value: string | undefined }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">
                <PubkeyValue value={value} link alignRight />
            </td>
        </tr>
    );
}

function EnumRow({ label, value }: { label: string; value: AuctionEnum | undefined }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">
                <EnumBadge value={value} />
            </td>
        </tr>
    );
}

function SlotRow({ label, value }: { label: string; value: number | undefined }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">{value ? <Slot slot={value} link /> : <Muted>None</Muted>}</td>
        </tr>
    );
}

function HashRow({
    label,
    base58,
    base64,
    placeholder,
}: {
    label: string;
    base58?: string | undefined;
    base64?: string | undefined;
    placeholder?: string | undefined;
}) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">
                {placeholder ? (
                    <Muted>{placeholder}</Muted>
                ) : (
                    <>
                        <div className="font-monospace">{base58 || base64 || <Muted>None</Muted>}</div>
                        {base58 && base64 ? <div className="small text-muted">Base64: {base64}</div> : undefined}
                    </>
                )}
            </td>
        </tr>
    );
}

function ArrayRow({ label, values }: { label: string; values: unknown[] | undefined }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-lg-end">
                {values && values.length > 0 ? (
                    <span className="font-monospace">{values.map(formatArrayValue).join(', ')}</span>
                ) : (
                    <Muted>None</Muted>
                )}
            </td>
        </tr>
    );
}

function BitmapRow({ label, value }: { label: string; value: number }) {
    return (
        <tr>
            <td>{label}</td>
            <td className="text-right">
                <VerifierBitmap value={value} />
            </td>
        </tr>
    );
}

function PubkeyList({ values, indexes }: { values: string[] | undefined; indexes?: number[] | undefined }) {
    const indexed = valuesWithIndexes(values, indexes);
    if (indexed.length === 0) {
        return <Muted>None</Muted>;
    }

    return (
        <div className="d-inline-flex flex-column gap-1">
            {indexed.map(({ index, value }) => (
                <div className="d-flex align-items-center justify-content-end gap-2" key={`${index}-${value}`}>
                    <span className="badge bg-info-soft">#{index}</span>
                    <PubkeyValue value={value} link />
                </div>
            ))}
        </div>
    );
}

function PubkeyValue({ value, link, alignRight }: { value: string | undefined; link?: boolean; alignRight?: boolean }) {
    const pubkey = toPubkey(value);
    if (!pubkey) {
        return <Muted>None</Muted>;
    }
    return (
        <Address
            pubkey={pubkey}
            {...(link !== undefined ? { link } : {})}
            {...(alignRight !== undefined ? { alignRight } : {})}
            raw
        />
    );
}

function EnumBadge({ value }: { value: AuctionEnum | undefined }) {
    if (!value) {
        return <Muted>Unknown</Muted>;
    }
    const terminal = value.terminal === true;
    return (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <Badge ui="dashkit" variant={terminal ? 'success' : 'info'}>
                {formatName(value.name)}
            </Badge>
            <span className="text-dark-muted-foreground">#{value.value}</span>
        </span>
    );
}

function VerifierRanges({ ranges, rewards }: { ranges: number[] | undefined; rewards: number[] | undefined }) {
    const rows = (rewards ?? [])
        .map((reward, index) => {
            const start = ranges?.[index * 2] ?? 0;
            const end = ranges?.[index * 2 + 1] ?? 0;
            return { end, index, reward, start };
        })
        .filter(({ start, end, reward }) => start !== 0 || end !== 0 || reward !== 0);

    if (rows.length === 0) {
        return <Muted>None</Muted>;
    }
    return (
        <div className="grid gap-2">
            {rows.map(({ index, start, end, reward }) => (
                <span className="flex flex-wrap items-center gap-2" key={index}>
                    <Badge ui="dashkit" variant="info">
                        Verifier #{index}
                    </Badge>
                    <span className="whitespace-nowrap">
                        <span className="text-dark-muted-foreground">Tokens </span>
                        <span className="font-mono tabular-nums">
                            {formatValue(start)}–{formatValue(end)}
                        </span>
                    </span>
                    <span className="whitespace-nowrap">
                        <span className="text-dark-muted-foreground">Reward </span>
                        <span className="font-mono tabular-nums">{formatValue(reward)}</span>
                    </span>
                </span>
            ))}
        </div>
    );
}

function Muted({ children }: { children: React.ReactNode }) {
    return <span className="text-muted">{children}</span>;
}

function toPubkey(value: string | undefined): PublicKey | undefined {
    if (!value || value === DEFAULT_PUBKEY) {
        return undefined;
    }
    try {
        return new PublicKey(value);
    } catch {
        return undefined;
    }
}

function valuesWithIndexes(values: string[] | undefined, indexes: number[] | undefined) {
    if (!values) {
        return [];
    }
    const selected = indexes?.length
        ? indexes.map(index => ({ index, value: values.at(index) }))
        : values.map((value, index) => ({ index, value }));
    return selected.filter(({ value }) => Boolean(toPubkey(value)));
}

function formatName(value: string | undefined) {
    if (!value) {
        return 'Unknown';
    }
    return value.includes('_') ? snakeToTitleCase(value) : camelToTitleCase(value);
}

function formatVersionLabel(layoutVersion: string | undefined, fallback: string) {
    if (!layoutVersion) {
        return fallback;
    }
    if (layoutVersion === 'v4Flux') {
        return 'V4 (Flux)';
    }
    return layoutVersion.toUpperCase();
}

function formatValue(value: unknown) {
    if (value === undefined || (typeof value === 'object' && !value) || value === '') {
        return 'None';
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value.toLocaleString('en-US') : String(value);
    }
    return String(value);
}

function formatArrayValue(value: unknown) {
    return typeof value === 'string' ? formatName(value) : formatValue(value);
}

function layoutVersionText(value: ConfigPolicyV2Info['v2AccountLayoutVersion'] | undefined) {
    if (value === undefined) {
        return 'Unknown';
    }
    if (typeof value === 'string') {
        return value;
    }
    return `Invalid (${value.raw})`;
}

function lifecycleHashPlaceholder(info: BundleEscrowV2Info, stage: 'auction' | 'result' | 'verification') {
    const status = info.status?.value;
    if (!isZeroLifecycleHash(info, stage)) {
        return undefined;
    }

    if (stage === 'auction') {
        if (status === BUNDLE_STATUS.open) return 'Settlement not committed yet';
        if (status === BUNDLE_STATUS.expired) return 'Expired before settlement';
        if (status === BUNDLE_STATUS.insufficientEligibleVerifiers) return 'Insufficient eligible verifiers';
        return 'Zero hash';
    }

    if (stage === 'result') {
        if (status === BUNDLE_STATUS.open || status === BUNDLE_STATUS.awarded) return 'Result not posted yet';
        if (status === BUNDLE_STATUS.expired) {
            return isZeroLifecycleHash(info, 'auction') ? 'Expired before settlement' : 'Expired before result';
        }
        if (status === BUNDLE_STATUS.insufficientEligibleVerifiers) return 'Insufficient eligible verifiers';
        return 'Zero hash';
    }

    if (status === BUNDLE_STATUS.open || status === BUNDLE_STATUS.awarded || status === BUNDLE_STATUS.resultPosted) {
        return 'Verification not finalized yet';
    }
    if (status === BUNDLE_STATUS.expired) {
        if (isZeroLifecycleHash(info, 'auction')) return 'Expired before settlement';
        if (isZeroLifecycleHash(info, 'result')) return 'Expired before result';
        return 'Expired before verification';
    }
    if (status === BUNDLE_STATUS.insufficientEligibleVerifiers) {
        return 'Insufficient eligible verifiers';
    }
    return 'Zero hash';
}

function isZeroLifecycleHash(info: BundleEscrowV2Info, stage: 'auction' | 'result' | 'verification') {
    switch (stage) {
        case 'auction':
            return isZeroHash(info.auctionHashBase58, info.auctionHash);
        case 'result':
            return isZeroHash(info.resultHashBase58, info.resultHash);
        case 'verification':
            return isZeroHash(info.verificationHashBase58, info.verificationHash);
    }
}

function isZeroHash(base58: string | undefined, base64: string | undefined) {
    return base58 === DEFAULT_PUBKEY || base64 === ZERO_HASH_BASE64;
}
