import { fetchAnsDomains } from '@entities/domain/server';
import { PublicKey } from '@solana/web3.js';
import { Cluster, solanaServerRpcUrl } from '@utils/cluster';
import { NextResponse } from 'next/server';

import { isRetryableError } from '@/app/shared/lib/errors';
import { ERROR_CACHE_HEADERS, NO_STORE_HEADERS } from '@/app/shared/lib/http-utils';
import { Logger } from '@/app/shared/lib/logger';

const CACHE_HEADERS = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' };

type Params = {
    params: Promise<{
        address: string;
    }>;
};

export async function GET(_request: Request, props: Params) {
    const { address } = await props.params;

    try {
        new PublicKey(address);
    } catch {
        return NextResponse.json({ error: 'Invalid wallet address' }, { status: 400 });
    }

    // ANS lookups are Solana Mainnet only; fail closed with `no-store` when no dedicated Solana
    // Mainnet RPC is configured so Kalgan is never scanned and empty results are not cached 24h.
    if (!solanaServerRpcUrl(Cluster.Mainnet)) {
        return NextResponse.json({ domains: [] }, { headers: NO_STORE_HEADERS, status: 503 });
    }

    try {
        const domains = await fetchAnsDomains(address);
        return NextResponse.json({ domains }, { headers: CACHE_HEADERS });
    } catch (error) {
        if (isRetryableError(error)) {
            Logger.warn('[api:ans-domains] Transient RPC error', { sentry: true, sentryExtras: { address } });
            return NextResponse.json({ domains: [] }, { headers: ERROR_CACHE_HEADERS, status: 502 });
        }
        Logger.panic(new Error('[api:ans-domains] Failed to fetch ANS domains', { cause: error }), {
            sentryExtras: { address },
        });
        return NextResponse.json({ domains: [] }, { headers: { 'Cache-Control': 'no-store' }, status: 500 });
    }
}
