import { describe, expect, test } from 'vitest';

import { resolveAuctionInstructionName } from '../detection.js';
import { AUCTION_CODAMA_IDL } from '../idl.js';
import { getAuctionInstructionByteLength } from '../instructions.js';
import { AUCTION_PROGRAM_ID } from '../program-ids.js';

describe('resolveAuctionInstructionName', () => {
    test('should enforce exact byte length (accept size, reject size-1 and size+1) for every instruction', () => {
        const instructions = AUCTION_CODAMA_IDL.program.instructions ?? [];
        expect(instructions.length).toBeGreaterThan(0);

        for (const ix of instructions) {
            const tagArg = (ix.arguments ?? []).find(arg => arg.name === 'discriminator');
            const defaultValue = tagArg?.defaultValue;
            const tag = defaultValue?.kind === 'numberValueNode' ? defaultValue.number : undefined;
            const expectedSize = getAuctionInstructionByteLength(ix.name);
            expect(tag).toBeTypeOf('number');
            expect(expectedSize).toBeTypeOf('number');

            const exact = new Uint8Array(expectedSize as number);
            exact[0] = tag as number;
            expect(resolveAuctionInstructionName(AUCTION_PROGRAM_ID, exact)).toBeTruthy();

            if ((expectedSize as number) > 1) {
                const shortBuf = new Uint8Array((expectedSize as number) - 1);
                shortBuf[0] = tag as number;
                expect(resolveAuctionInstructionName(AUCTION_PROGRAM_ID, shortBuf)).toBeUndefined();
            }

            const longBuf = new Uint8Array((expectedSize as number) + 1);
            longBuf[0] = tag as number;
            expect(resolveAuctionInstructionName(AUCTION_PROGRAM_ID, longBuf)).toBeUndefined();
        }
    });
});
