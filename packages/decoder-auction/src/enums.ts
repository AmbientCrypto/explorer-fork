import { getBase58Decoder, getBase64Decoder, getBase64Encoder, type ReadonlyUint8Array } from '@solana/kit';

import type { AuctionEnum } from './types.js';

const BASE58_DECODER = getBase58Decoder();
const BASE64_DECODER = getBase64Decoder();
const BASE64_ENCODER = getBase64Encoder();

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

export const DEFAULT_PUBKEY = '11111111111111111111111111111111';

const BUNDLE_STATUS_META: Readonly<Record<number, { name: string; terminal: boolean }>> = {
    0: { name: 'open', terminal: false },
    1: { name: 'awarded', terminal: false },
    2: { name: 'resultPosted', terminal: false },
    3: { name: 'finalizedVerified', terminal: true },
    4: { name: 'finalizedRejected', terminal: true },
    5: { name: 'expired', terminal: true },
    6: { name: 'provisionalVerified', terminal: false },
    7: { name: 'provisionalRejected', terminal: false },
    8: { name: 'disputed', terminal: false },
    9: { name: 'insufficientEligibleVerifiers', terminal: true },
};

const REQUEST_TIER_NAMES: Readonly<Record<number, string>> = {
    0: 'eco',
    1: 'standard',
    2: 'pro',
    3: 'small',
    4: 'large',
};

// Matches `ConfigPolicyV2::tier_config` array index order in `auction-api`.
export const CONFIG_POLICY_TIER_ORDER: readonly string[] = ['eco', 'small', 'standard', 'pro', 'large'];

const VERDICT_NAMES: Readonly<Record<number, string>> = {
    0: 'unset',
    1: 'verified',
    2: 'rejected',
};

const DISPUTE_KIND_NAMES: Readonly<Record<number, string>> = {
    0: 'unset',
    1: 'missedVerification',
    2: 'paidVerdictDispute',
};

const BOND_DISPOSITION_NAMES: Readonly<Record<number, string>> = {
    0: 'pending',
    1: 'refundable',
    2: 'forfeited',
    3: 'burned',
};

const SELECTION_PHASE_NAMES: Readonly<Record<number, string>> = {
    0: 'initial',
    1: 'replacement',
};

const POLICY_FLAG_BITS: readonly { bit: bigint; name: string }[] = [
    { bit: 0n, name: 'allowServiceOpenEscrowArgsBypass' },
    { bit: 1n, name: 'allowServiceCommitOverride' },
    { bit: 2n, name: 'allowServiceResultPostOverride' },
    { bit: 3n, name: 'allowServiceFinalizeOverride' },
    { bit: 4n, name: 'allowServicePageBackedFinalizeBypass' },
    { bit: 5n, name: 'allowServicePageBackedFinalizePayout' },
];

export function decodeBundleStatus(value: number): AuctionEnum {
    const meta = Object.prototype.hasOwnProperty.call(BUNDLE_STATUS_META, value)
        ? BUNDLE_STATUS_META[value]
        : undefined;
    return meta ? { name: meta.name, terminal: meta.terminal, value } : { name: 'unknown', terminal: false, value };
}

export function decodeRequestTier(value: number): AuctionEnum {
    const name = Object.prototype.hasOwnProperty.call(REQUEST_TIER_NAMES, value)
        ? REQUEST_TIER_NAMES[value]
        : undefined;
    return { name: name ?? 'unknown', value };
}

export function decodeVerdict(value: number): AuctionEnum {
    const name = Object.prototype.hasOwnProperty.call(VERDICT_NAMES, value) ? VERDICT_NAMES[value] : undefined;
    return { name: name ?? 'unknown', value };
}

export function decodeDisputeKind(value: number): AuctionEnum {
    const name = Object.prototype.hasOwnProperty.call(DISPUTE_KIND_NAMES, value)
        ? DISPUTE_KIND_NAMES[value]
        : undefined;
    return { name: name ?? 'unknown', value };
}

export function decodeBondDisposition(value: number): AuctionEnum {
    const name = Object.prototype.hasOwnProperty.call(BOND_DISPOSITION_NAMES, value)
        ? BOND_DISPOSITION_NAMES[value]
        : undefined;
    return { name: name ?? 'unknown', value };
}

export function decodeSelectionPhase(value: number): AuctionEnum {
    const name = Object.prototype.hasOwnProperty.call(SELECTION_PHASE_NAMES, value)
        ? SELECTION_PHASE_NAMES[value]
        : undefined;
    return { name: name ?? 'unknown', value };
}

export function decodePolicyFlags(rawBits: unknown): { bits: number; names: string[] } {
    let flagBits = 0n;
    if (typeof rawBits === 'bigint') {
        flagBits = rawBits >= 0n ? rawBits : 0n;
    } else if (typeof rawBits === 'number' && Number.isSafeInteger(rawBits) && rawBits >= 0) {
        flagBits = BigInt(rawBits);
    }

    const names: string[] = [];
    for (const flag of POLICY_FLAG_BITS) {
        if ((flagBits & (1n << flag.bit)) !== 0n) {
            names.push(flag.name);
        }
    }
    return { bits: toNumber(flagBits), names };
}

export function decodeConfigLayoutVersion(raw: number): string | { invalid: true; raw: number } {
    switch (raw) {
        case 1:
            return 'v1';
        case 2:
            return 'v2';
        case 3:
            return 'v3';
        case 4:
            return 'v4';
        default:
            return { invalid: true, raw };
    }
}

export function bitmapIndexes(bitmap: number): number[] {
    const indexes: number[] = [];
    for (let bit = 0; bit < 8; bit += 1) {
        if ((bitmap & (1 << bit)) !== 0) {
            indexes.push(bit);
        }
    }
    return indexes;
}

export function nonDefaultPubkeyIndexes(pubkeys: readonly string[]): number[] {
    const indexes: number[] = [];
    for (const [index, value] of pubkeys.entries()) {
        if (value !== DEFAULT_PUBKEY) {
            indexes.push(index);
        }
    }
    return indexes;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && Boolean(value) && !Array.isArray(value);
}

export function toSafeNumber(value: unknown): number | undefined {
    if (typeof value === 'number') {
        return Number.isSafeInteger(value) ? value : undefined;
    }
    if (typeof value === 'bigint') {
        if (value > MAX_SAFE_BIGINT || value < MIN_SAFE_BIGINT) {
            return undefined;
        }
        return Number(value);
    }
    return undefined;
}

export function toNumber(value: unknown, fallback = 0): number {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : fallback;
    }
    if (typeof value === 'bigint') {
        if (value > MAX_SAFE_BIGINT) {
            return Number.MAX_SAFE_INTEGER;
        }
        if (value < MIN_SAFE_BIGINT) {
            return Number.MIN_SAFE_INTEGER;
        }
        return Number(value);
    }
    return fallback;
}

export function toStringValue(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

export function toNumberArray(value: unknown): number[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map(item => toNumber(item));
}

export function toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map(item => toStringValue(item));
}

export function decodeCodamaBytes(value: unknown): ReadonlyUint8Array | undefined {
    if (value instanceof Uint8Array) {
        return value;
    }
    if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && typeof value[1] === 'string') {
        if (value[0] === 'base64') {
            return BASE64_ENCODER.encode(value[1]);
        }
    }
    return undefined;
}

export function decodeHashField(value: unknown): { base58: string; base64: string } {
    const bytes = decodeCodamaBytes(value);
    if (!bytes) {
        return { base58: '', base64: '' };
    }
    return {
        base58: BASE58_DECODER.decode(bytes),
        base64: BASE64_DECODER.decode(bytes),
    };
}

export function encodePubkeyBytes(bytes: ReadonlyUint8Array): string {
    return BASE58_DECODER.decode(bytes);
}
