import { parseInstruction } from '@codama/dynamic-parsers';
import type { AccountMeta, Instruction } from '@solana/kit';
import type { InstructionNode, TypeNode } from 'codama';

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

const NUMBER_FORMAT_SIZES: Readonly<Record<string, number>> = {
    f32: 4,
    f64: 8,
    i128: 16,
    i16: 2,
    i32: 4,
    i64: 8,
    i8: 1,
    u128: 16,
    u16: 2,
    u32: 4,
    u64: 8,
    u8: 1,
};

function buildDefinedTypeMap(): Map<string, TypeNode> {
    const map = new Map<string, TypeNode>();
    for (const definedType of AUCTION_CODAMA_IDL.program.definedTypes ?? []) {
        map.set(definedType.name, definedType.type);
    }
    return map;
}

const DEFINED_TYPES = buildDefinedTypeMap();

function computeTypeByteLength(typeNode: TypeNode): number | undefined {
    switch (typeNode.kind) {
        case 'numberTypeNode':
            return Object.prototype.hasOwnProperty.call(NUMBER_FORMAT_SIZES, typeNode.format)
                ? NUMBER_FORMAT_SIZES[typeNode.format]
                : undefined;
        case 'publicKeyTypeNode':
            return 32;
        case 'fixedSizeTypeNode':
            return typeNode.size;
        case 'arrayTypeNode': {
            if (typeNode.count.kind !== 'fixedCountNode') {
                return undefined;
            }
            const itemSize = computeTypeByteLength(typeNode.item);
            return itemSize === undefined ? undefined : typeNode.count.value * itemSize;
        }
        case 'structTypeNode': {
            let total = 0;
            for (const field of typeNode.fields ?? []) {
                const fieldSize = computeTypeByteLength(field.type);
                if (fieldSize === undefined) {
                    return undefined;
                }
                total += fieldSize;
            }
            return total;
        }
        case 'definedTypeLinkNode': {
            const target = DEFINED_TYPES.get(typeNode.name);
            return target ? computeTypeByteLength(target) : undefined;
        }
        default:
            return undefined;
    }
}

function computeInstructionByteLength(instructionNode: InstructionNode): number | undefined {
    let total = 0;
    for (const arg of instructionNode.arguments ?? []) {
        const argSize = computeTypeByteLength(arg.type);
        if (argSize === undefined) {
            return undefined;
        }
        total += argSize;
    }
    return total;
}

function buildInstructionByteLengthMap(): Map<string, number> {
    const sizes = new Map<string, number>();
    for (const ix of AUCTION_CODAMA_IDL.program.instructions ?? []) {
        const size = computeInstructionByteLength(ix);
        if (size !== undefined) {
            sizes.set(ix.name, size);
        }
    }
    return sizes;
}

const INSTRUCTION_BYTE_LENGTHS = buildInstructionByteLengthMap();

export function getAuctionInstructionByteLength(name: string): number | undefined {
    return INSTRUCTION_BYTE_LENGTHS.get(name);
}

/**
 * Maps input instruction accounts against a Codama `InstructionNode`, correctly handling
 * `optionalAccountStrategy: 'omitted'` even when an optional account precedes required trailing
 * accounts (e.g. `claimFluxEarnings` and `claimDisputeBond`), and rejecting truncated account lists.
 */
function mapInstructionAccounts(
    instructionNode: InstructionNode,
    inputAccounts: readonly AccountMeta[],
): { accounts: Record<string, string>; remainingAccounts: string[] } | undefined {
    const specAccounts = instructionNode.accounts ?? [];
    const requiredCount = specAccounts.filter(account => !account.isOptional).length;
    if (inputAccounts.length < requiredCount) {
        return undefined;
    }

    const optionalCount = specAccounts.length - requiredCount;
    const optionalSlotsToFill = Math.min(optionalCount, inputAccounts.length - requiredCount);

    const accounts: Record<string, string> = {};
    let cursor = 0;
    let optionalFilled = 0;

    for (const specAccount of specAccounts) {
        if (specAccount.isOptional) {
            if (optionalFilled < optionalSlotsToFill) {
                const input = inputAccounts[cursor];
                if (!input) {
                    return undefined;
                }
                accounts[camelToSnake(specAccount.name)] = input.address;
                cursor += 1;
                optionalFilled += 1;
            }
            continue;
        }

        const input = inputAccounts[cursor];
        if (!input) {
            return undefined;
        }
        accounts[camelToSnake(specAccount.name)] = input.address;
        cursor += 1;
    }

    const remainingAccounts = inputAccounts.slice(cursor).map(account => account.address);
    return { accounts, remainingAccounts };
}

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
    if (key === 'policy_flags' && (typeof value === 'bigint' || typeof value === 'number')) {
        return decodePolicyFlags(value);
    }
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
        if (!instructionNode || instructionNode.kind !== 'instructionNode') {
            return undefined;
        }

        const expectedByteLength = INSTRUCTION_BYTE_LENGTHS.get(instructionNode.name);
        if (expectedByteLength !== undefined && ix.data.byteLength !== expectedByteLength) {
            return undefined;
        }

        const mappedAccounts = mapInstructionAccounts(instructionNode, ix.accounts ?? []);
        if (!mappedAccounts) {
            return undefined;
        }

        const info: Record<string, unknown> = { ...mappedAccounts.accounts };
        if (mappedAccounts.remainingAccounts.length > 0) {
            info['remaining_accounts'] = mappedAccounts.remainingAccounts;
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
            type: camelToSnake(instructionNode.name),
        };
    } catch {
        return undefined;
    }
}
