import { Domain, resolveDomain } from '@entities/domain/server';
import { Cluster, solanaServerRpcUrl } from '@utils/cluster';
import { NextResponse } from 'next/server';
import { is } from 'superstruct';

import { isRetryableFetchError } from '@/app/shared/lib/errors';
import { ERROR_CACHE_HEADERS } from '@/app/shared/lib/http-utils';
import { Logger } from '@/app/shared/lib/logger';

type Params = {
    params: Promise<{
        domain: string;
    }>;
};

const CACHE_HEADERS = { 'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600' };

const NO_CACHE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(_request: Request, props: Params) {
    const { domain } = await props.params;

    if (!is(domain, Domain)) {
        Logger.warn(`Invalid domain input rejected: ${domain}`);
        return NextResponse.json(null, { headers: NO_CACHE_HEADERS, status: 400 });
    }

    // Domain resolution is Solana Mainnet only; fail closed without caching when no dedicated
    // Solana Mainnet RPC is configured so Kalgan is never queried and `null` is not cached 24h.
    if (!solanaServerRpcUrl(Cluster.Mainnet)) {
        return NextResponse.json(null, { headers: NO_CACHE_HEADERS, status: 503 });
    }

    try {
        const domainInfo = await resolveDomain(domain);

        return NextResponse.json(domainInfo, { headers: CACHE_HEADERS });
    } catch (error) {
        if (isRetryableFetchError(error)) {
            Logger.warn('[api:domain-info] Upstream connection failed', { sentry: true, sentryExtras: { domain } });
            return NextResponse.json(null, { headers: ERROR_CACHE_HEADERS, status: 502 });
        }
        Logger.panic(new Error('[api:domain-info] Failed to resolve domain', { cause: error }), {
            sentryExtras: { domain },
        });
        return NextResponse.json(null, { headers: NO_CACHE_HEADERS, status: 500 });
    }
}
