import { parseInstruction } from '@codama/dynamic-parsers';
import type { Instruction } from '@solana/kit';

import {
    decodeCodamaBytes,
    decodeDisputeKind,
    decodeHashField,
    decodePolicyFlags,
    decodeRequestTier,
    decodeVerdict,
    isRecord,
    toNumber,
} from './enums.js';
import { AUCTION_CODAMA_IDL } from './idl.js';
import { isAuctionProgramId } from './program-ids.js';
import type { AuctionDecodedInstruction } from './types.js';

function camelToSnake(input: string): string {
    let out = '';
    for (let index = 0; index < input.length; index += 1) {
        const char = input.charAt(index);
        const prev = index > 0 ? input.charAt(index - 1) : '';
        const isUpper = char >= 'A' && char <= 'Z';
        const isDigit = char >= '0' && char <= '9';
        const prevIsLower = prev >= 'a' && prev <= 'z';
        const prevIsUpper = prev >= 'A' && prev <= 'Z';
        if (isUpper && index > 0 && (prevIsLower || (prev >= '0' && prev <= '9'))) {
            out += `_${char.toLowerCase()}`;
        } else if (isDigit && prevIsLower && index > 0) {
            out += `_${char}`;
        } else if (isUpper && prevIsUpper) {
            out += char.toLowerCase();
        } else {
            out += char.toLowerCase();
        }
    }
    return out;
}

function isReservedKey(key: string): boolean {
    return key === 'discriminator' || key === 'reserved' || key.startsWith('reserved');
}

function normalizeScalar(key: string, value: unknown): unknown {
    if (typeof value === 'bigint') {
        const asNumber =
            value <= BigInt(Number.MAX_SAFE_INTEGER) && value >= BigInt(Number.MIN_SAFE_INTEGER)
                ? Number(value)
                : value.toString();
        if (typeof asNumber === 'number') {
            return decorateEnumNumber(key, asNumber);
        }
        return asNumber;
    }
    if (typeof value === 'number') {
        return decorateEnumNumber(key, value);
    }
    if (typeof value === 'string' || typeof value === 'boolean') {
        return value;
    }

    const bytes = decodeCodamaBytes(value);
    if (bytes) {
        const hash = decodeHashField(value);
        return key.includes('hash') || key.includes('commitment') ? hash.base58 || hash.base64 : hash.base64;
    }

    if (Array.isArray(value)) {
        return value.map(item => normalizeScalar(key, item));
    }

    if (isRecord(value)) {
        return normalizeObject(value);
    }

    return value;
}

function decorateEnumNumber(key: string, value: number): unknown {
    switch (key) {
        case 'reward_tier':
        case 'tier':
            return decodeRequestTier(value);
        case 'verdict':
            return decodeVerdict(value);
        case 'kind':
            return decodeDisputeKind(value);
        case 'policy_flags':
            return decodePolicyFlags(value);
        default:
            return value;
    }
}

function normalizeObject(record: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    const pageEntryCount = typeof record['pageEntryCount'] === 'number' ? record['pageEntryCount'] : undefined;
    const pricingEntryCount = typeof record['pricingEntryCount'] === 'number' ? record['pricingEntryCount'] : undefined;

    for (const [rawKey, rawValue] of Object.entries(record)) {
        if (isReservedKey(rawKey)) {
            continue;
        }
        const snakeKey = camelToSnake(rawKey);
        if (rawKey === 'pageEntries' && Array.isArray(rawValue) && pageEntryCount !== undefined) {
            out[snakeKey] = rawValue.slice(0, pageEntryCount).map(item => normalizeScalar(snakeKey, item));
            continue;
        }
        if (rawKey === 'pricingEntries' && Array.isArray(rawValue) && pricingEntryCount !== undefined) {
            out[snakeKey] = rawValue.slice(0, pricingEntryCount).map(item => normalizeScalar(snakeKey, item));
            continue;
        }
        out[snakeKey] = normalizeScalar(snakeKey, rawValue);
    }
    return out;
}

export function decodeAuctionInstruction(ix: Instruction): AuctionDecodedInstruction | undefined {
    if (!isAuctionProgramId(ix.programAddress) || !ix.data || ix.data.byteLength < 1) {
        return undefined;
    }

    try {
        const parsed = parseInstruction(AUCTION_CODAMA_IDL, {
            accounts: ix.accounts ?? [],
            data: ix.data,
            programAddress: ix.programAddress,
        });
        if (!parsed) {
            return undefined;
        }

        const instructionNode = parsed.path[parsed.path.length - 1];
        const instructionName = instructionNode?.kind === 'instructionNode' ? instructionNode.name : undefined;
        if (!instructionName) {
            return undefined;
        }

        const info: Record<string, unknown> = {};
        for (const account of parsed.accounts) {
            info[camelToSnake(account.name)] = account.address;
        }

        const inputAccounts = ix.accounts ?? [];
        if (inputAccounts.length > parsed.accounts.length) {
            info['remaining_accounts'] = inputAccounts.slice(parsed.accounts.length).map(account => account.address);
        }

        if (isRecord(parsed.data)) {
            const normalizedData = normalizeObject(parsed.data);
            for (const [key, value] of Object.entries(normalizedData)) {
                if (!Object.prototype.hasOwnProperty.call(info, key)) {
                    info[key] = value;
                } else {
                    info[`arg_${key}`] = value;
                }
            }
        }

        // Preserve entry counts explicitly even when zero so instruction cards reflect exact counts.
        if (isRecord(parsed.data) && typeof parsed.data['pageEntryCount'] === 'number') {
            info['page_entry_count'] = toNumber(parsed.data['pageEntryCount']);
        }
        if (isRecord(parsed.data) && typeof parsed.data['pricingEntryCount'] === 'number') {
            info['pricing_entry_count'] = toNumber(parsed.data['pricingEntryCount']);
        }

        return {
            info,
            type: camelToSnake(instructionName),
        };
    } catch {
        return undefined;
    }
}
