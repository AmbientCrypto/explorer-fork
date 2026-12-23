import { type GenesisHash, GenesisHashFromString } from '@entities/chain-id/@x/cluster';
import { create } from 'superstruct';

import { Logger } from '@/app/shared/lib/logger';

import { getRpc } from './get-rpc';

const SERVER_GENESIS_HASH_TIMEOUT_MS = 2_000;
const POSITIVE_CACHE_TTL_MS = 10 * 60 * 1_000;
const MAX_CACHE_ENTRIES = 16;

type CacheEntry = {
    expiresAt: number;
    genesisHash: GenesisHash;
};

const genesisHashCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<GenesisHash | undefined>>();

function readCachedGenesisHash(rpcUrl: string, now: number): GenesisHash | undefined {
    const entry = genesisHashCache.get(rpcUrl);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
        genesisHashCache.delete(rpcUrl);
        return undefined;
    }
    return entry.genesisHash;
}

function writeCachedGenesisHash(rpcUrl: string, genesisHash: GenesisHash, now: number): void {
    // Re-insert so the oldest key stays first for bounded FIFO eviction.
    genesisHashCache.delete(rpcUrl);
    if (genesisHashCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = genesisHashCache.keys().next().value;
        if (oldestKey !== undefined) {
            genesisHashCache.delete(oldestKey);
        }
    }
    genesisHashCache.set(rpcUrl, {
        expiresAt: now + POSITIVE_CACHE_TTL_MS,
        genesisHash,
    });
}

function safeRpcOrigin(rpcUrl: string): string | undefined {
    try {
        return new URL(rpcUrl).origin;
    } catch {
        return undefined;
    }
}

async function fetchServerGenesisHash(rpcUrl: string, abortSignal?: AbortSignal): Promise<GenesisHash | undefined> {
    const timeoutSignal = AbortSignal.timeout(SERVER_GENESIS_HASH_TIMEOUT_MS);
    const signal = abortSignal ? AbortSignal.any([timeoutSignal, abortSignal]) : timeoutSignal;
    try {
        const raw = await getRpc(rpcUrl).getGenesisHash().send({ abortSignal: signal });
        const genesisHash = create(raw, GenesisHashFromString);
        writeCachedGenesisHash(rpcUrl, genesisHash, Date.now());
        return genesisHash;
    } catch (error) {
        Logger.warn('[cluster] Failed to resolve server genesis hash', {
            cause: error instanceof Error ? error.message : error,
            rpcOrigin: safeRpcOrigin(rpcUrl),
        });
        return undefined;
    }
}

/**
 * Resolves and caches an RPC endpoint's genesis hash on the server with a bounded timeout.
 * Never throws: failures return `undefined` so OG/share/receipt routes degrade safely.
 */
export async function getServerGenesisHash(
    rpcUrl: string,
    options?: { abortSignal?: AbortSignal },
): Promise<GenesisHash | undefined> {
    const cached = readCachedGenesisHash(rpcUrl, Date.now());
    if (cached !== undefined) {
        return cached;
    }

    // Coalesce concurrent requests without caller-specific abort signals so one caller's
    // timeout cannot cancel another caller's shared lookup.
    if (!options?.abortSignal) {
        const existing = inFlightRequests.get(rpcUrl);
        if (existing) {
            return existing;
        }
        const request = fetchServerGenesisHash(rpcUrl).finally(() => {
            inFlightRequests.delete(rpcUrl);
        });
        inFlightRequests.set(rpcUrl, request);
        return request;
    }

    return fetchServerGenesisHash(rpcUrl, options.abortSignal);
}

/** Clears the in-memory genesis hash cache (for unit tests). */
export function clearServerGenesisHashCache(): void {
    genesisHashCache.clear();
    inFlightRequests.clear();
}
