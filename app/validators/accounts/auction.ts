import { any, enums, type Infer, type } from 'superstruct';

export type {
    AuctionDecodedAccount,
    AuctionEnum,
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
} from '@explorer/decoder-auction';
export { AUCTION_PROGRAM_ID } from '@explorer/decoder-auction/program-ids';

export type AuctionAccountType = Infer<typeof AuctionAccountType>;
export const AuctionAccountType = enums([
    'bundleEscrowV2',
    'bundleVerifierPageV2',
    'configPolicyV2',
    'legacyConfig',
    'bundleVerificationDispute',
    'minerFluxBalance',
    'replayAnchorV1',
    'replayClassRemovalV1',
]);

export type AuctionAccount = Infer<typeof AuctionAccount>;
export const AuctionAccount = type({
    info: any(),
    type: AuctionAccountType,
});
