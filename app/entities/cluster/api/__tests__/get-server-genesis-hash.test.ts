import { GENESIS_HASHES } from '@entities/chain-id';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Logger } from '@/app/shared/lib/logger';

const mocks = vi.hoisted(() => ({
    getGenesisHashSend: vi.fn(),
    getRpc: vi.fn(),
}));

vi.mock('../get-rpc', () => ({
    getRpc: (url: string) => {
        mocks.getRpc(url);
        return {
            getGenesisHash: () => ({
                send: (opts: unknown) => mocks.getGenesisHashSend(url, opts),
            }),
        };
    },
}));

import { clearServerGenesisHashCache, getServerGenesisHash } from '../get-server-genesis-hash';

const AMBIENT_URL = 'https://rpc.ambient.xyz';
const SOLANA_URL = 'https://solana-mainnet.example.com/?api-key=secret-token';

describe('getServerGenesisHash', () => {
    beforeEach(() => {
        clearServerGenesisHashCache();
        vi.useFakeTimers();
        vi.spyOn(Logger, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('should resolve and cache valid genesis hashes per RPC URL', async () => {
        mocks.getGenesisHashSend.mockResolvedValue(GENESIS_HASHES.MAINNET);

        const first = await getServerGenesisHash(SOLANA_URL);
        const second = await getServerGenesisHash(SOLANA_URL);

        expect(first).toBe(GENESIS_HASHES.MAINNET);
        expect(second).toBe(GENESIS_HASHES.MAINNET);
        expect(mocks.getGenesisHashSend).toHaveBeenCalledTimes(1);
    });

    it('should coalesce concurrent lookups for the same RPC URL', async () => {
        mocks.getGenesisHashSend.mockResolvedValue(GENESIS_HASHES.AMBIENT_KALGAN);

        const [a, b] = await Promise.all([getServerGenesisHash(AMBIENT_URL), getServerGenesisHash(AMBIENT_URL)]);

        expect(a).toBe(GENESIS_HASHES.AMBIENT_KALGAN);
        expect(b).toBe(GENESIS_HASHES.AMBIENT_KALGAN);
        expect(mocks.getGenesisHashSend).toHaveBeenCalledTimes(1);
    });

    it('should re-fetch after the cache TTL expires', async () => {
        mocks.getGenesisHashSend
            .mockResolvedValueOnce(GENESIS_HASHES.AMBIENT_KALGAN)
            .mockResolvedValueOnce(GENESIS_HASHES.MAINNET);

        expect(await getServerGenesisHash(AMBIENT_URL)).toBe(GENESIS_HASHES.AMBIENT_KALGAN);

        vi.advanceTimersByTime(10 * 60 * 1_000 + 1);

        expect(await getServerGenesisHash(AMBIENT_URL)).toBe(GENESIS_HASHES.MAINNET);
        expect(mocks.getGenesisHashSend).toHaveBeenCalledTimes(2);
    });

    it('should return undefined safely on RPC failure without caching the error or logging URL query tokens', async () => {
        mocks.getGenesisHashSend
            .mockRejectedValueOnce(new Error('rpc timeout'))
            .mockResolvedValueOnce(GENESIS_HASHES.MAINNET);

        expect(await getServerGenesisHash(SOLANA_URL)).toBeUndefined();
        expect(Logger.warn).toHaveBeenCalledWith('[cluster] Failed to resolve server genesis hash', {
            cause: 'rpc timeout',
            rpcOrigin: 'https://solana-mainnet.example.com',
        });

        // Next call should retry rather than staying stuck on the transient failure.
        expect(await getServerGenesisHash(SOLANA_URL)).toBe(GENESIS_HASHES.MAINNET);
        expect(mocks.getGenesisHashSend).toHaveBeenCalledTimes(2);
    });

    it('should return undefined when the RPC returns a malformed genesis hash', async () => {
        mocks.getGenesisHashSend.mockResolvedValue('not-a-valid-base58-hash!!!');

        expect(await getServerGenesisHash(AMBIENT_URL)).toBeUndefined();
    });
});
