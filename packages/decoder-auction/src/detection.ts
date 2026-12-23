import type { ReadonlyUint8Array } from '@solana/kit';

import { AUCTION_PROGRAM_ID, isAuctionProgramId } from './program-ids.js';

interface InstructionNameRule {
    name: string;
    size: number;
}

// Derived directly from src/idl/ambient-auction-v2.json; unit tests assert exact byte-length parity with every IDL instruction.
const INSTRUCTION_NAMES_BY_TAG: Readonly<Record<number, readonly InstructionNameRule[]>> = {
    12: [{ name: 'Open Bundle Escrow V2', size: 137 }],
    13: [{ name: 'Commit Auction Settlement V2', size: 73 }],
    14: [
        { name: 'Post Bundle Result V2', size: 817 },
        { name: 'Post Bundle Result V3', size: 865 },
    ],
    15: [{ name: 'Finalize Bundle Verification V2', size: 57 }],
    16: [{ name: 'Claim Winner Lstake V2', size: 1 }],
    17: [{ name: 'Claim Verifier Lstake V2', size: 1 }],
    18: [{ name: 'Expire Bundle Escrow V2', size: 1 }],
    19: [
        { name: 'Init Config Policy V2', size: 617 },
        { name: 'Init Config Policy Small V3', size: 585 },
    ],
    20: [
        { name: 'Set Config Policy V2', size: 193 },
        { name: 'Set Config Policy Small V3', size: 161 },
    ],
    21: [{ name: 'Init Bundle Verifier Page V2', size: 17 }],
    22: [
        { name: 'Dispute Bundle Verification V2', size: 9 },
        { name: 'Dispute Bundle Verification V2 Round', size: 13 },
    ],
    23: [{ name: 'Select Bundle Verifiers V2', size: 1 }],
    25: [{ name: 'Slash Small Credits', size: 17 }],
    26: [{ name: 'Open Bundle Escrow V4', size: 145 }],
    27: [{ name: 'Close Bundle Verifier Page V4', size: 9 }],
    28: [{ name: 'Authorize Bundle Dispute Evidence V4', size: 137 }],
    29: [{ name: 'Claim Small Credits V4', size: 1 }],
    30: [{ name: 'Open Priced Bundle Escrow V4', size: 177 }],
    31: [
        { name: 'Post Bundle Pricing', size: 297 },
        { name: 'Post Flux Bundle Pricing', size: 329 },
    ],
    32: [{ name: 'Seal Bundle Pricing', size: 9 }],
    33: [{ name: 'Commit Auction Settlement V3', size: 65 }],
    34: [{ name: 'Open Small Bundle Escrow V4', size: 161 }],
    35: [{ name: 'Commit Small Auction Settlement V4', size: 33 }],
    41: [{ name: 'Claim Flux Earnings', size: 1 }],
    42: [{ name: 'Withdraw Flux Earnings', size: 1 }],
    43: [{ name: 'Claim Bundle Refund', size: 1 }],
    44: [{ name: 'Claim Dispute Bond', size: 1 }],
};

export function resolveAuctionInstructionName(programId: string, data: ReadonlyUint8Array): string | undefined {
    if (!isAuctionProgramId(programId) || data.byteLength < 1) {
        return undefined;
    }

    const tag = data[0];
    if (tag === undefined || !Object.prototype.hasOwnProperty.call(INSTRUCTION_NAMES_BY_TAG, tag)) {
        return undefined;
    }

    const rules = INSTRUCTION_NAMES_BY_TAG[tag];
    if (!rules) {
        return undefined;
    }

    for (const rule of rules) {
        if (rule.size === data.byteLength) {
            return rule.name;
        }
    }

    return undefined;
}

export { AUCTION_PROGRAM_ERRORS, type AuctionProgramErrorInfo, decodeAuctionProgramError } from './errors.js';
export {
    AUCTION_CONFIG_POLICY_V2_PDA,
    AUCTION_LEGACY_CONFIG_PDA,
    AUCTION_PROGRAM_ID,
    AUCTION_PROGRAM_LABEL,
    isAuctionProgramId,
} from './program-ids.js';
export const AUCTION_PROGRAM_IDS: readonly [typeof AUCTION_PROGRAM_ID] = [AUCTION_PROGRAM_ID];
