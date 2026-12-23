import { AccountRole, address } from '@solana/kit';
import { describe, expect, test } from 'vitest';

import { resolveAuctionInstructionName } from '../detection.js';
import { AUCTION_CODAMA_IDL } from '../idl.js';
import { decodeAuctionInstruction } from '../instructions.js';
import { AUCTION_PROGRAM_ID } from '../program-ids.js';

const PROGRAM_ADDR = address(AUCTION_PROGRAM_ID);
const ADDR_A = address('ALhvE1Amuo4uYbg7sTpaot5T3h5ThGvuE3SQaUPjLj9T');
const ADDR_B = address('1pJG95AjqYu9hPodWEi9zijHPLSgkkx3NRLkBjkumNa');
const ADDR_C = address('143Q6TT6tZk42r3KLwa8SJrXhKcKJD4r1GiVdAgJwFT');
const ADDR_D = address('BBfkx4Agw8VB2JAcFDLw65xxTboHZqomTBTAhLoX8Chy');
const ADDR_E = address('AVqw9vWRqH3DwdSncA6HixrWHACW4vpGoMvSZBmXsVn1');
const ADDR_SYS = address('11111111111111111111111111111111');

describe('decodeAuctionInstruction', () => {
    test('should recognize every instruction discriminator declared in the Codama IDL', () => {
        const instructions = AUCTION_CODAMA_IDL.program.instructions ?? [];
        expect(instructions.length).toBeGreaterThan(0);
        for (const ix of instructions) {
            const tagArg = (ix.arguments ?? []).find(arg => arg.name === 'discriminator');
            const defaultValue = tagArg?.defaultValue;
            const tag = defaultValue?.kind === 'numberValueNode' ? defaultValue.number : undefined;
            expect(tag, `Missing tag for ${ix.name}`).toBeTypeOf('number');

            const sizeDisc = ix.discriminators?.find(disc => disc.kind === 'sizeDiscriminatorNode');
            const byteLen = sizeDisc?.kind === 'sizeDiscriminatorNode' ? sizeDisc.size : 1;
            const data = new Uint8Array(byteLen);
            data[0] = tag as number;

            const name = resolveAuctionInstructionName(AUCTION_PROGRAM_ID, data);
            expect(name, `Missing name resolver entry for ${ix.name} (tag ${tag}, size ${byteLen})`).toBeTruthy();
        }
    });

    test('should decode withdrawFluxEarnings instruction', () => {
        const decoded = decodeAuctionInstruction({
            accounts: [
                { address: ADDR_A, role: AccountRole.WRITABLE_SIGNER },
                { address: ADDR_B, role: AccountRole.WRITABLE },
            ],
            data: new Uint8Array([42]),
            programAddress: PROGRAM_ADDR,
        });

        expect(decoded).toEqual({
            info: {
                miner: ADDR_A,
                miner_balance: ADDR_B,
            },
            type: 'withdraw_flux_earnings',
        });
    });

    test('should distinguish 9B disputeBundleVerificationV2 from 13B disputeBundleVerificationV2Round and keep trailing accounts', () => {
        const data9 = new Uint8Array(9);
        data9[0] = 22;
        data9[1] = 2; // PaidVerdictDispute

        const baseAccounts = [
            { address: ADDR_A, role: AccountRole.WRITABLE_SIGNER },
            { address: ADDR_B, role: AccountRole.WRITABLE },
            { address: ADDR_C, role: AccountRole.WRITABLE },
            { address: ADDR_D, role: AccountRole.WRITABLE },
            { address: ADDR_E, role: AccountRole.READONLY },
            { address: ADDR_SYS, role: AccountRole.READONLY },
        ];

        const decoded9 = decodeAuctionInstruction({
            accounts: baseAccounts,
            data: data9,
            programAddress: PROGRAM_ADDR,
        });
        expect(decoded9?.type).toBe('dispute_bundle_verification_v2');
        expect(decoded9?.info['kind']).toEqual({ name: 'paidVerdictDispute', value: 2 });
        expect(decoded9?.info['bundle_escrow']).toBe(ADDR_B);

        const data13 = new Uint8Array(13);
        data13[0] = 22;
        data13[1] = 1; // MissedVerification
        new DataView(data13.buffer).setUint32(9, 4, true);

        const decoded13 = decodeAuctionInstruction({
            accounts: [
                ...baseAccounts,
                { address: address('SysvarAuctionVerifiers111111111111111111111'), role: AccountRole.READONLY },
                { address: address('HNSxCE1DE3WELJwoTht659u4AJ3oSJEHPy5ZqPro8aQK'), role: AccountRole.WRITABLE },
            ],
            data: data13,
            programAddress: PROGRAM_ADDR,
        });
        expect(decoded13?.type).toBe('dispute_bundle_verification_v2_round');
        expect(decoded13?.info['round']).toBe(4);
        expect(decoded13?.info['remaining_accounts']).toEqual(['HNSxCE1DE3WELJwoTht659u4AJ3oSJEHPy5ZqPro8aQK']);
    });

    test('should distinguish 297B postBundlePricing from 329B postFluxBundlePricing', () => {
        const pricing297 = new Uint8Array(297);
        pricing297[0] = 31;
        pricing297[3] = 1; // pricingEntryCount = 1
        const view297 = new DataView(pricing297.buffer);
        view297.setBigUint64(9 + 32, 256n, true); // maxOutputTokens
        view297.setBigUint64(9 + 40, 10n, true); // pricePerOutputToken

        const accounts = [
            { address: ADDR_A, role: AccountRole.READONLY_SIGNER },
            { address: ADDR_B, role: AccountRole.WRITABLE },
            { address: ADDR_C, role: AccountRole.WRITABLE },
        ];

        const decoded297 = decodeAuctionInstruction({
            accounts,
            data: pricing297,
            programAddress: PROGRAM_ADDR,
        });
        expect(decoded297?.type).toBe('post_bundle_pricing');
        expect(decoded297?.info['pricing_entry_count']).toBe(1);
        expect(Array.isArray(decoded297?.info['pricing_entries'])).toBe(true);
        expect((decoded297?.info['pricing_entries'] as unknown[]).length).toBe(1);

        const pricing329 = new Uint8Array(329);
        pricing329.set(pricing297, 0);
        pricing329[297] = 1; // flux.jobBitmap
        new DataView(pricing329.buffer).setUint32(305, 50_000, true);
        const decoded329 = decodeAuctionInstruction({
            accounts,
            data: pricing329,
            programAddress: PROGRAM_ADDR,
        });
        expect(decoded329?.type).toBe('post_flux_bundle_pricing');
        expect(decoded329?.info['flux']).toBeDefined();
    });

    test('should return undefined safely for non-auction programs, unknown tags, or truncated data', () => {
        expect(
            decodeAuctionInstruction({
                accounts: [],
                data: new Uint8Array([42]),
                programAddress: ADDR_SYS,
            }),
        ).toBeUndefined();
        expect(
            decodeAuctionInstruction({
                accounts: [],
                data: new Uint8Array([255]),
                programAddress: PROGRAM_ADDR,
            }),
        ).toBeUndefined();
        expect(
            decodeAuctionInstruction({
                accounts: [],
                data: new Uint8Array([26, 1, 2]),
                programAddress: PROGRAM_ADDR,
            }),
        ).toBeUndefined();
        expect(resolveAuctionInstructionName(ADDR_SYS, new Uint8Array([42]))).toBeUndefined();
        expect(resolveAuctionInstructionName(AUCTION_PROGRAM_ID, new Uint8Array())).toBeUndefined();
    });
});
