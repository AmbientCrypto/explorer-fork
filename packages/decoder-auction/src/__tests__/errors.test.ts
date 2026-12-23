import { describe, expect, test } from 'vitest';

import { AUCTION_PROGRAM_ERRORS, decodeAuctionProgramError } from '../errors.js';
import { AUCTION_CODAMA_IDL } from '../idl.js';

describe('decodeAuctionProgramError', () => {
    test('should stay in exact parity with all errors declared in the Codama IDL', () => {
        const idlErrors = AUCTION_CODAMA_IDL.program.errors ?? [];
        expect(idlErrors.length).toBeGreaterThan(0);
        expect(Object.keys(AUCTION_PROGRAM_ERRORS)).toHaveLength(idlErrors.length);

        for (const error of idlErrors) {
            const expectedName = error.name.charAt(0).toUpperCase() + error.name.slice(1);
            expect(decodeAuctionProgramError(error.code)).toEqual({
                code: error.code,
                message: error.message,
                name: expectedName,
            });
        }
    });

    test('should decode known error codes including code 0 and postcondition errors', () => {
        expect(decodeAuctionProgramError(0)).toEqual({
            code: 0,
            message: 'Unknown auction error',
            name: 'Unknown',
        });
        expect(decodeAuctionProgramError(68)).toEqual({
            code: 68,
            message: 'Claim deadline has passed',
            name: 'ClaimDeadlinePassed',
        });
        expect(decodeAuctionProgramError(9007)).toEqual({
            code: 9007,
            message: 'Instruction did not create or close the account as expected',
            name: 'PostconditionAccountLifecycle',
        });
    });

    test('should return undefined for unknown, negative, or non-integer error codes', () => {
        expect(decodeAuctionProgramError(-1)).toBeUndefined();
        expect(decodeAuctionProgramError(999_999)).toBeUndefined();
        expect(decodeAuctionProgramError(1.5)).toBeUndefined();
        expect(decodeAuctionProgramError(Number.NaN)).toBeUndefined();
    });
});
