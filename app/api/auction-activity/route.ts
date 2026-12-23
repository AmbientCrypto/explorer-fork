import { getRpc, resolveServerClusterUrl } from '@entities/cluster/server';
import { isRetryableError, isRpcMisconfigError } from '@shared/lib/errors';
import { ERROR_CACHE_HEADERS, isTimeoutError, NO_STORE_HEADERS } from '@shared/lib/http-utils';
import { Logger } from '@shared/lib/logger';
import { UPSTREAM_TIMEOUT_MS } from '@shared/lib/timeouts';
import { address } from '@solana/kit';
import { AUCTION_SIGNATURE_LIMIT, summarizeAuctionActivity } from '@utils/auction-activity';
import { AUCTION_PROGRAM_ID } from '@validators/accounts/auction';
import { NextResponse } from 'next/server';

// Caching recent auction signatures at the CDN absorbs homepage traffic bursts so visitors do not
// trigger a 1,000-signature RPC scan per page load against the rate-limited public RPC node.
const AUCTION_ACTIVITY_CACHE_HEADERS = {
    'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300',
};

// Above the RPC timeout bound so classified error branches answer cleanly before the platform cuts off.
export const maxDuration = 35;

const AUCTION_PROGRAM_ADDRESS = address(AUCTION_PROGRAM_ID);

/** Known clusters only. A custom URL comes from the caller, so the server must never be aimed at it. */
export async function GET(request: Request) {
    const { search, searchParams } = new URL(request.url);
    const clusterParam = searchParams.get('cluster');

    // Enforce canonical query shape so extra query parameters cannot bypass CDN cache keys.
    if (clusterParam === null || search !== `?cluster=${clusterParam}`) {
        Logger.warn('[api:auction-activity] Rejected a query that is not the canonical shape');
        return NextResponse.json({ error: 'Invalid query params' }, { headers: NO_STORE_HEADERS, status: 400 });
    }

    const context = { cluster: clusterParam };
    const resolved = resolveServerClusterUrl(clusterParam);

    if (resolved.kind === 'refused') {
        Logger.warn('[api:auction-activity] Refused a cluster the server must not resolve', context);
        return NextResponse.json({ error: 'Invalid cluster' }, { headers: NO_STORE_HEADERS, status: 400 });
    }

    if (resolved.kind === 'unconfigured') {
        Logger.error(new Error('[api:auction-activity] No endpoint configured for cluster'), {
            sentry: true,
            sentryExtras: context,
        });
        return NextResponse.json({ error: 'Cluster not configured' }, { headers: ERROR_CACHE_HEADERS, status: 500 });
    }

    try {
        const rpc = getRpc(resolved.url);
        const signatures = await rpc
            .getSignaturesForAddress(AUCTION_PROGRAM_ADDRESS, {
                commitment: 'confirmed',
                limit: AUCTION_SIGNATURE_LIMIT,
            })
            .send({ abortSignal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });

        const summary = summarizeAuctionActivity(signatures, Math.floor(Date.now() / 1000), AUCTION_SIGNATURE_LIMIT);
        return NextResponse.json(summary, { headers: AUCTION_ACTIVITY_CACHE_HEADERS });
    } catch (error) {
        if (isTimeoutError(error)) {
            Logger.warn('[api:auction-activity] RPC request timed out', { sentry: true, sentryExtras: context });
            return NextResponse.json(
                { error: 'Upstream request timed out' },
                { headers: ERROR_CACHE_HEADERS, status: 504 },
            );
        }

        if (isRetryableError(error)) {
            Logger.warn('[api:auction-activity] RPC error fetching auction activity', {
                sentry: true,
                sentryExtras: { ...context, rpcError: error instanceof Error ? error.message : String(error) },
            });
            return NextResponse.json({ error: 'Upstream RPC error' }, { headers: ERROR_CACHE_HEADERS, status: 503 });
        }

        if (isRpcMisconfigError(error)) {
            Logger.error(error, { sentry: true, sentryExtras: { ...context, reason: 'rpc-refused' } });
            return NextResponse.json({ error: 'Upstream RPC error' }, { headers: ERROR_CACHE_HEADERS, status: 502 });
        }

        Logger.error(new Error('[api:auction-activity] Request failed', { cause: error }), {
            sentry: true,
            sentryExtras: {
                ...context,
                reason: 'unclassified',
                rpcError: error instanceof Error ? error.message : String(error),
            },
        });
        return NextResponse.json(
            { error: 'Failed to fetch auction activity' },
            { headers: ERROR_CACHE_HEADERS, status: 503 },
        );
    }
}
