import * as clusterServer from '@entities/cluster/server';
import {
    createSolanaRpc,
    SOLANA_ERROR__JSON_RPC__INTERNAL_ERROR,
    SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
    SolanaError,
} from '@solana/kit';
import { AUCTION_SIGNATURE_LIMIT } from '@utils/auction-activity';
import { Cluster } from '@utils/cluster';
import { AUCTION_PROGRAM_ID } from '@validators/accounts/auction';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { connectionFailure, httpError, reported } from '@/app/__tests__/rpc-errors';
import { Logger } from '@/app/shared/lib/logger';
import { UPSTREAM_TIMEOUT_MS } from '@/app/shared/lib/timeouts';

import { GET, maxDuration } from '../route';

const mocks = { getSignaturesForAddress: vi.fn(), send: vi.fn() };

vi.mocked(createSolanaRpc).mockImplementation(
    () => ({ getSignaturesForAddress: mocks.getSignaturesForAddress }) as never,
);

const MAINNET_RPC_URL = 'https://mainnet.test/rpc';
const TESTNET_RPC_URL = 'https://testnet.test/rpc';
const NO_STORE = 'no-store, max-age=0';
const ERROR_CACHE = 'public, max-age=30, s-maxage=30';
const SUCCESS_CACHE = 'public, max-age=30, s-maxage=60, stale-while-revalidate=300';

describe('GET /api/auction-activity', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv('MAINNET_RPC_URL', MAINNET_RPC_URL);
        vi.stubEnv('TESTNET_RPC_URL', TESTNET_RPC_URL);
        mocks.getSignaturesForAddress.mockReturnValue({ send: mocks.send });
        mocks.send.mockResolvedValue([]);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
    });

    it.each([
        ['mainnet-beta', Cluster.Mainnet, MAINNET_RPC_URL],
        ['testnet', Cluster.Testnet, TESTNET_RPC_URL],
    ])('should dial the endpoint configured for %s', async (_name, cluster, expectedUrl) => {
        await GET(createRequest(cluster));

        expect(createSolanaRpc).toHaveBeenCalledWith(expectedUrl);
        expect(mocks.getSignaturesForAddress).toHaveBeenCalledWith(AUCTION_PROGRAM_ID, {
            commitment: 'confirmed',
            limit: AUCTION_SIGNATURE_LIMIT,
        });
    });

    it('should return an empty summary with CDN cache headers when there are no signatures', async () => {
        const response = await GET(createRequest(Cluster.Mainnet));

        expect(response.status).toBe(200);
        expect(response.headers.get('Cache-Control')).toBe(SUCCESS_CACHE);
        expect(await response.json()).toEqual({
            failedSampled: 0,
            sampleCapped: false,
            sampleWindowLabel: 'no timestamped txs',
            sampled: 0,
            timedSampled: 0,
            txs1h: { complete: true, count: 0 },
            txs24h: { complete: true, count: 0 },
        });
    });

    it('should summarize bigint blockTimes and errors from @solana/kit signatures', async () => {
        const now = Math.floor(Date.now() / 1000);
        mocks.send.mockResolvedValue([
            { blockTime: BigInt(now - 60), err: null },
            { blockTime: BigInt(now - 7_200), err: { InstructionError: [0, 'Custom'] } },
            { blockTime: BigInt(now - 90_000), err: null },
        ]);

        const response = await GET(createRequest(Cluster.Mainnet));

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            failedSampled: 1,
            latestBlockTime: now - 60,
            oldestBlockTime: now - 90_000,
            sampleCapped: false,
            sampleWindowLabel: 'covers 24h+',
            sampled: 3,
            timedSampled: 3,
            txs1h: { complete: true, count: 1 },
            txs24h: { complete: true, count: 2 },
        });
    });

    it('should keep maxDuration above the upstream RPC timeout', () => {
        expect(maxDuration * 1000).toBeGreaterThan(UPSTREAM_TIMEOUT_MS);
    });

    it.each([
        ['missing cluster param', ''],
        ['extra query params', `?cluster=${Cluster.Mainnet}&extra=1`],
        ['custom cluster', `?cluster=${Cluster.Custom}`],
        ['unknown cluster', '?cluster=999'],
    ])('should reject %s with 400 and no-store', async (_reason, query) => {
        const response = await GET(new Request(`http://localhost:3000/api/auction-activity${query}`));

        expect(response.status).toBe(400);
        expect(response.headers.get('Cache-Control')).toBe(NO_STORE);
        expect(mocks.getSignaturesForAddress).not.toHaveBeenCalled();
    });

    it('should fall back to the default endpoint when a server RPC env var is blank', async () => {
        vi.stubEnv('TESTNET_RPC_URL', '');

        const response = await GET(createRequest(Cluster.Testnet));

        expect(response.status).toBe(200);
        expect(createSolanaRpc).toHaveBeenCalledWith('https://rpc.ambient.xyz');
    });

    it('should report a known cluster with no endpoint configured', async () => {
        vi.spyOn(clusterServer, 'resolveServerClusterUrl').mockReturnValueOnce({
            cluster: Cluster.Testnet,
            kind: 'unconfigured',
        });

        const response = await GET(createRequest(Cluster.Testnet));

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ error: 'Cluster not configured' });
        expect(response.headers.get('Cache-Control')).toBe(ERROR_CACHE);
        expect(Logger.error).toHaveBeenCalledWith(expect.any(Error), reported({ cluster: Cluster.Testnet.toString() }));
    });

    it('should return 504 on upstream timeout', async () => {
        mocks.send.mockRejectedValue(new DOMException('timed out', 'TimeoutError'));

        const response = await GET(createRequest(Cluster.Mainnet));

        expect(response.status).toBe(504);
        expect(response.headers.get('Cache-Control')).toBe(ERROR_CACHE);
    });

    it('should return 503 on retryable RPC failure', async () => {
        mocks.send.mockRejectedValue(
            new SolanaError(SOLANA_ERROR__JSON_RPC__INTERNAL_ERROR, { __serverMessage: 'internal error' }),
        );

        const response = await GET(createRequest(Cluster.Mainnet));

        expect(response.status).toBe(503);
        expect(response.headers.get('Cache-Control')).toBe(ERROR_CACHE);
    });

    it('should return 502 on RPC misconfiguration', async () => {
        mocks.send.mockRejectedValue(
            new SolanaError(SOLANA_ERROR__JSON_RPC__INVALID_PARAMS, { __serverMessage: 'invalid params' }),
        );

        const response = await GET(createRequest(Cluster.Mainnet));

        expect(response.status).toBe(502);
        expect(response.headers.get('Cache-Control')).toBe(ERROR_CACHE);
    });

    it('should return 503 on unclassified connection or HTTP errors', async () => {
        mocks.send.mockRejectedValueOnce(connectionFailure('ECONNRESET')).mockRejectedValueOnce(httpError(429));

        const first = await GET(createRequest(Cluster.Mainnet));
        const second = await GET(createRequest(Cluster.Mainnet));

        expect(first.status).toBe(503);
        expect(second.status).toBe(503);
    });
});

function createRequest(cluster: Cluster): Request {
    return new Request(`http://localhost:3000/api/auction-activity?cluster=${cluster}`);
}
