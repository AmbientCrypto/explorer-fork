import { describe, expect, test } from 'vitest';

import { decodeAuctionAccount } from '../accounts.js';
import { KALGAN_AUCTION_FIXTURES } from './kalgan-fixtures.js';

function fromBase64(value: string): Uint8Array {
    return new Uint8Array(Buffer.from(value, 'base64'));
}

describe('decodeAuctionAccount', () => {
    test('should decode live Kalgan 1568B configPolicyV2 account', () => {
        const bytes = fromBase64(KALGAN_AUCTION_FIXTURES.configPolicyV2.base64);
        expect(bytes.byteLength).toBe(1568);

        const decoded = decodeAuctionAccount(bytes, { address: KALGAN_AUCTION_FIXTURES.configPolicyV2.address });
        expect(decoded?.type).toBe('configPolicyV2');
        if (decoded?.type !== 'configPolicyV2') throw new Error('Expected configPolicyV2');

        expect(decoded.info.bump).toBe(254);
        expect(decoded.info.minimumBundleAuctionPairs).toBe(2);
        expect(decoded.info.maxAuctionCreditsPerUpdate).toBe(1_000_000_000);
        expect(decoded.info.v2VerifiersPerAuction).toBe(3);
        expect(decoded.info.v2VerifierQuorum).toBe(2);
        expect(decoded.info.v2AccountLayoutVersion).toBe('v4');
        expect(decoded.info.policyFlags).toEqual({
            bits: 48,
            names: ['allowServicePageBackedFinalizeBypass', 'allowServicePageBackedFinalizePayout'],
        });
        expect(decoded.info.adminAuthorities[0]).toBe('ALhvE1Amuo4uYbg7sTpaot5T3h5ThGvuE3SQaUPjLj9T');
        expect(decoded.info.adminAuthorityIndexes).toEqual([0]);
        expect(decoded.info.serviceAuthorities.slice(0, 2)).toEqual([
            'HNSxCE1DE3WELJwoTht659u4AJ3oSJEHPy5ZqPro8aQK',
            'BBfkx4Agw8VB2JAcFDLw65xxTboHZqomTBTAhLoX8Chy',
        ]);
        expect(decoded.info.serviceAuthorityIndexes).toEqual([0, 1]);
        expect(Object.keys(decoded.info.tierConfigs)).toEqual(['eco', 'small', 'standard', 'pro', 'large']);
        expect(decoded.info.tierConfigs['eco']?.requestsPerBundle).toBe(30);
        expect(decoded.info.tierConfigs['small']?.requestsPerBundle).toBe(12);
        expect(decoded.info.tierConfigs['standard']?.requestsPerBundle).toBe(5);
        expect(decoded.info.tierConfigs['pro']?.requestsPerBundle).toBe(2);
        expect(decoded.info.tierConfigs['large']?.requestsPerBundle).toBe(1);

        // Must reject a 1568B account at a non-PDA address.
        expect(decodeAuctionAccount(bytes, { address: '11111111111111111111111111111112' })).toBeUndefined();

        // High bits (>32) in the u64 policyFlags bitfield must not wrap or drop known low flags.
        const highBitPolicy = new Uint8Array(bytes);
        new DataView(highBitPolicy.buffer).setBigUint64(16, (1n << 40n) | 48n, true);
        const decodedHighBit = decodeAuctionAccount(highBitPolicy, {
            address: KALGAN_AUCTION_FIXTURES.configPolicyV2.address,
        });
        expect(decodedHighBit?.type).toBe('configPolicyV2');
        if (decodedHighBit?.type !== 'configPolicyV2') throw new Error('Expected configPolicyV2');
        expect(decodedHighBit.info.policyFlags.names).toEqual([
            'allowServicePageBackedFinalizeBypass',
            'allowServicePageBackedFinalizePayout',
        ]);
    });

    test('should decode live Kalgan 656B bundleEscrowV4Original accounts', () => {
        const bytes = fromBase64(KALGAN_AUCTION_FIXTURES.escrowV4Expired.base64);
        expect(bytes.byteLength).toBe(656);

        const decoded = decodeAuctionAccount(bytes, { address: KALGAN_AUCTION_FIXTURES.escrowV4Expired.address });
        expect(decoded?.type).toBe('bundleEscrowV2');
        if (decoded?.type !== 'bundleEscrowV2') throw new Error('Expected bundleEscrowV2');

        expect(decoded.info.layoutVersion).toBe('v4');
        expect(decoded.info.status).toEqual({ name: 'expired', terminal: true, value: 5 });
        expect(decoded.info.rewardTier).toEqual({ name: 'standard', value: 1 });
        expect(decoded.info.coordinator).toBe('BBfkx4Agw8VB2JAcFDLw65xxTboHZqomTBTAhLoX8Chy');
        expect(decoded.info.totalInputTokens).toBe(4849);
        expect(decoded.info.maxOutputTokens).toBe(256);
        expect(decoded.info.escrowLamports).toBe(2560);
        expect(decoded.info.lifecycle).toBeDefined();
        expect(decoded.info.pricing).toBeDefined();

        const withPage = decodeAuctionAccount(fromBase64(KALGAN_AUCTION_FIXTURES.escrowV4WithPage.base64), {
            address: KALGAN_AUCTION_FIXTURES.escrowV4WithPage.address,
        });
        expect(withPage?.type).toBe('bundleEscrowV2');
        if (withPage?.type !== 'bundleEscrowV2') throw new Error('Expected bundleEscrowV2');
        expect(withPage.info.winnerNodePubkey).toBe('5CAWTSX2bUvueV5X8yBNVfMhHEAt8BTSEsWrpCWJiHMh');
        expect(withPage.info.selectedVerifierIndexes).toEqual([0, 1, 2]);
        expect(withPage.info.postedOutputTokens).toBe(256);
    });

    test('should decode live Kalgan 1200B bundleVerifierPageV4Original accounts', () => {
        const pricingOnlyBytes = fromBase64(KALGAN_AUCTION_FIXTURES.verifierPageV4PricingOnly.base64);
        expect(pricingOnlyBytes.byteLength).toBe(1200);

        const pricingOnly = decodeAuctionAccount(pricingOnlyBytes, {
            address: KALGAN_AUCTION_FIXTURES.verifierPageV4PricingOnly.address,
        });
        expect(pricingOnly?.type).toBe('bundleVerifierPageV2');
        if (pricingOnly?.type !== 'bundleVerifierPageV2') throw new Error('Expected bundleVerifierPageV2');

        expect(pricingOnly.info.layoutVersion).toBe('v4');
        expect(pricingOnly.info.bundleEscrow).toBe('HMsv8JJwj33pVxG5fDBPg7RAGTrvznvk7gNS1YRLLosk');
        expect(pricingOnly.info.entryCount).toBe(0);
        expect(pricingOnly.info.entries).toEqual([]);
        expect(pricingOnly.info.lifecycle?.funder).toBe('BBfkx4Agw8VB2JAcFDLw65xxTboHZqomTBTAhLoX8Chy');
        expect(pricingOnly.info.lifecycle?.settlementDeadlineSlot).toBe(396603);
        expect(pricingOnly.info.pricing?.pricingEntryCount).toBe(1);
        expect(pricingOnly.info.pricing?.pricingEntries).toEqual([
            {
                jobId: '7L83RjqTgpYsihCv6JFgPoJMwRTKSmCqiujVBd5Jsh1',
                maxOutputTokens: 256,
                pricePerOutputToken: 10,
            },
        ]);

        const verified = decodeAuctionAccount(fromBase64(KALGAN_AUCTION_FIXTURES.verifierPageV4Verified.base64), {
            address: KALGAN_AUCTION_FIXTURES.verifierPageV4Verified.address,
        });
        expect(verified?.type).toBe('bundleVerifierPageV2');
        if (verified?.type !== 'bundleVerifierPageV2') throw new Error('Expected bundleVerifierPageV2');
        expect(verified.info.bundleEscrow).toBe(KALGAN_AUCTION_FIXTURES.escrowV4WithPage.address);
        expect(verified.info.entryCount).toBe(1);
        expect(verified.info.entries[0]?.jobId).toBe('7L3zuzFjDfJJnzhyBrgVWsxN8ZEntYvfkh1dHBuLSzT');
        expect(verified.info.entries[0]?.verdict).toEqual({ name: 'verified', value: 1 });
        expect(verified.info.entries[0]?.acceptedOutputTokens).toBe(256);
    });

    test('should decode live Kalgan 48B legacy V1 config and reject non-PDA 48B accounts', () => {
        const bytes = fromBase64(KALGAN_AUCTION_FIXTURES.legacyConfigV1.base64);
        expect(bytes.byteLength).toBe(48);

        const decoded = decodeAuctionAccount(bytes, { address: KALGAN_AUCTION_FIXTURES.legacyConfigV1.address });
        expect(decoded).toEqual({
            info: {
                bump: 254,
                minimumBundleAuctionPairs: 2,
                updateAuthority: 'ALhvE1Amuo4uYbg7sTpaot5T3h5ThGvuE3SQaUPjLj9T',
            },
            type: 'legacyConfig',
        });

        expect(decodeAuctionAccount(bytes, { address: '11111111111111111111111111111112' })).toBeUndefined();

        const badBump = new Uint8Array(bytes);
        new DataView(badBump.buffer).setBigUint64(40, 256n, true);
        expect(
            decodeAuctionAccount(badBump, { address: KALGAN_AUCTION_FIXTURES.legacyConfigV1.address }),
        ).toBeUndefined();

        const unsafePairs = new Uint8Array(bytes);
        new DataView(unsafePairs.buffer).setBigUint64(32, BigInt(Number.MAX_SAFE_INTEGER) + 1n, true);
        expect(
            decodeAuctionAccount(unsafePairs, { address: KALGAN_AUCTION_FIXTURES.legacyConfigV1.address }),
        ).toBeUndefined();
    });

    test('should decode V4 Flux escrow, V4 Flux verifier page, disputes, miner flux balance, and replay accounts', () => {
        // 672B V4 Flux escrow: extend live 656B fixture with 16B FluxEscrowAward
        const v4FluxEscrow = new Uint8Array(672);
        v4FluxEscrow.set(fromBase64(KALGAN_AUCTION_FIXTURES.escrowV4Expired.base64), 0);
        const escrowView = new DataView(v4FluxEscrow.buffer);
        // Set disputeRoundBytes (offsets 570..575): byte0=1 (replay flag), bytes2..5=u32 LE 7
        v4FluxEscrow[570] = 1;
        escrowView.setUint32(572, 7, true);
        // Set FluxEscrowAward at offset 656: lamports=500, microLamports=250_000, hasFluxPricing=1, claimed=1
        escrowView.setBigUint64(656, 500n, true);
        escrowView.setUint32(664, 250_000, true);
        v4FluxEscrow[668] = 1;
        v4FluxEscrow[669] = 1;

        const decodedEscrow = decodeAuctionAccount(v4FluxEscrow);
        expect(decodedEscrow?.type).toBe('bundleEscrowV2');
        if (decodedEscrow?.type !== 'bundleEscrowV2') throw new Error('Expected bundleEscrowV2');
        expect(decodedEscrow.info.layoutVersion).toBe('v4Flux');
        expect(decodedEscrow.info.lifecycle?.replayLaneFlag).toBe(1);
        expect(decodedEscrow.info.lifecycle?.replayDisputeRound).toBe(7);
        expect(decodedEscrow.info.lifecycle?.preReplayDisputeRound).toBe(1 | (7 << 16));
        expect(decodedEscrow.info.fluxAward).toEqual({
            claimed: true,
            hasFluxPricing: true,
            lamports: 500,
            microLamports: 250_000,
        });

        // 1232B V4 Flux verifier page
        const v4FluxPage = new Uint8Array(1232);
        v4FluxPage.set(fromBase64(KALGAN_AUCTION_FIXTURES.verifierPageV4PricingOnly.base64), 0);
        v4FluxPage[1200] = 1; // jobBitmap bit 0
        new DataView(v4FluxPage.buffer).setUint32(1208, 123_456, true);
        const decodedPage = decodeAuctionAccount(v4FluxPage);
        expect(decodedPage?.type).toBe('bundleVerifierPageV2');
        if (decodedPage?.type !== 'bundleVerifierPageV2') throw new Error('Expected bundleVerifierPageV2');
        expect(decodedPage.info.layoutVersion).toBe('v4Flux');
        expect(decodedPage.info.fluxPricing?.jobBitmap).toBe(1);
        expect(decodedPage.info.fluxPricing?.microLamports[0]).toBe(123_456);

        // 328B V4 dispute
        const disputeV4 = new Uint8Array(328);
        disputeV4[0] = 10;
        disputeV4[1] = 4;
        disputeV4[40] = 2; // PaidVerdictDispute
        disputeV4[41] = 1; // Verified
        disputeV4[42] = 253; // bump
        disputeV4[43] = 3; // replacementVerifierCount
        disputeV4[44] = 2; // replacementVerifierQuorum
        const dv = new DataView(disputeV4.buffer);
        dv.setBigUint64(144, 500_000n, true); // replacementDeadlineSlot
        dv.setBigUint64(152, 10_000n, true); // bondLamports
        disputeV4[320] = 1; // authorized
        disputeV4[321] = 1; // bondDisposition = refundable
        dv.setUint32(322, 2, true); // disputeRound = 2
        const decodedDispute = decodeAuctionAccount(disputeV4);
        expect(decodedDispute?.type).toBe('bundleVerificationDispute');
        if (decodedDispute?.type !== 'bundleVerificationDispute') throw new Error('Expected dispute');
        expect(decodedDispute.info.layoutVersion).toBe('v4');
        expect(decodedDispute.info.kind).toEqual({ name: 'paidVerdictDispute', value: 2 });
        expect(decodedDispute.info.originalVerdict).toEqual({ name: 'verified', value: 1 });
        expect(decodedDispute.info.evidence?.authorized).toBe(true);
        expect(decodedDispute.info.evidence?.bondDisposition).toEqual({ name: 'refundable', value: 1 });
        expect(decodedDispute.info.evidence?.disputeRound).toBe(2);

        // Verify BOND_BURNED = 3 on V4 dispute evidence
        const burnedDispute = new Uint8Array(disputeV4);
        burnedDispute[321] = 3;
        const decodedBurned = decodeAuctionAccount(burnedDispute);
        expect(decodedBurned?.type).toBe('bundleVerificationDispute');
        if (decodedBurned?.type !== 'bundleVerificationDispute') throw new Error('Expected dispute');
        expect(decodedBurned.info.evidence?.bondDisposition).toEqual({ name: 'burned', value: 3 });

        // 24B MinerFluxBalance
        const balance = new Uint8Array(24);
        balance[0] = 13;
        balance[1] = 1;
        const bv = new DataView(balance.buffer);
        bv.setBigUint64(8, 12n, true);
        bv.setUint32(16, 345_000, true);
        bv.setUint32(20, 678, true);
        expect(decodeAuctionAccount(balance)).toEqual({
            info: { amb: 12, lamports: 345_000, microLamports: 678 },
            type: 'minerFluxBalance',
        });

        // 480B ReplayAnchorV1
        const anchor = new Uint8Array(480);
        anchor[0] = 11;
        anchor[1] = 1;
        const av = new DataView(anchor.buffer);
        av.setBigUint64(72, 10n, true); // firstSpanId
        av.setBigUint64(80, 1n, true); // anchorCount
        anchor[88] = 250; // bump
        av.setBigUint64(96, 10n, true); // recent[0].spanId
        av.setBigUint64(104, 420_000n, true); // recent[0].slot
        const decodedAnchor = decodeAuctionAccount(anchor);
        expect(decodedAnchor?.type).toBe('replayAnchorV1');
        if (decodedAnchor?.type !== 'replayAnchorV1') throw new Error('Expected replayAnchorV1');
        expect(decodedAnchor.info.anchorCount).toBe(1);
        expect(decodedAnchor.info.recent[0]?.slot).toBe(420_000);

        // 16B ReplayClassRemovalV1 (positive valid, zero rejected)
        const removal = new Uint8Array(16);
        removal[0] = 14;
        removal[1] = 1;
        expect(decodeAuctionAccount(removal)).toBeUndefined();
        new DataView(removal.buffer).setBigUint64(8, 3n, true);
        expect(decodeAuctionAccount(removal)).toEqual({
            info: { removalSeq: 3 },
            type: 'replayClassRemovalV1',
        });
    });

    test('should return undefined safely for empty, unknown, or truncated bytes', () => {
        expect(decodeAuctionAccount(new Uint8Array())).toBeUndefined();
        expect(decodeAuctionAccount(new Uint8Array([255, 1, 2, 3]))).toBeUndefined();
        expect(decodeAuctionAccount(new Uint8Array([8, 4, 0, 0, 0, 0, 0, 0]))).toBeUndefined();
    });
});
