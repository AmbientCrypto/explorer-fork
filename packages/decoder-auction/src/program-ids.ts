export const AUCTION_PROGRAM_ID = 'Auction111111111111111111111111111111111111' as const;

export const AUCTION_PROGRAM_LABEL = 'auction' as const;

/** Canonical PDA for legacy V1 `Config` (`["global_config"]`). */
export const AUCTION_LEGACY_CONFIG_PDA = '6ivvbx36nNPvVQB1vdSKBJSWnaQz8dPiaX4tS63ezbCr' as const;

/** Canonical PDA for `ConfigPolicyV2` (`["global_config", "policy_v2"]`). */
export const AUCTION_CONFIG_POLICY_V2_PDA = 'AVqw9vWRqH3DwdSncA6HixrWHACW4vpGoMvSZBmXsVn1' as const;

export function isAuctionProgramId(programId: string): boolean {
    return programId === AUCTION_PROGRAM_ID;
}
