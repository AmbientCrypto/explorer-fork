'use client';

import { STATS_LABEL_WIDTH } from '@components/LiveTransactionStatsCard';
import { Button } from '@components/shared/ui/button';
import { CollapsibleSection } from '@components/shared/ui/collapsible-section';
import { type ConnectableUrl, getRpc, shouldUseDirectRpc } from '@entities/cluster';
import { useCluster } from '@providers/cluster';
import { address } from '@solana/kit';
import type { Cluster } from '@utils/cluster';
import { useClusterPath } from '@utils/url';
import { AUCTION_PROGRAM_ID } from '@validators/accounts/auction';
import Link from 'next/link';
import { useCallback } from 'react';
import useSWR from 'swr';

import { Timestamp } from '@/app/components/shared/ui/timestamp';
import { ROUTE_TIMEOUT_MS, UPSTREAM_TIMEOUT_MS } from '@/app/shared/lib/timeouts';
import { KeyValue, TextValue } from '@/app/shared/ui/key-value';
import type { AuctionActivitySummary } from '@/app/utils/auction-activity';
import {
    AUCTION_SIGNATURE_LIMIT,
    formatFailedSampled,
    formatSampledCount,
    formatWindowCount,
    parseAuctionActivitySummary,
    shortenAuctionActivityError,
    summarizeAuctionActivity,
} from '@/app/utils/auction-activity';

const AUCTION_PROGRAM_ADDRESS = address(AUCTION_PROGRAM_ID);

async function fetchAuctionActivityFromRoute(cluster: Cluster): Promise<AuctionActivitySummary> {
    const response = await fetch(`/api/auction-activity?cluster=${cluster}`, {
        signal: AbortSignal.timeout(ROUTE_TIMEOUT_MS),
    });

    if (!response.ok) {
        let message = `/api/auction-activity returned ${response.status}`;
        try {
            const body: unknown = await response.json();
            if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
                message = body.error;
            }
        } catch {
            // Keep the status-based message when the error body is not JSON.
        }
        throw new Error(message);
    }

    return parseAuctionActivitySummary(await response.json());
}

async function fetchAuctionActivityFromRpc(endpoint: ConnectableUrl): Promise<AuctionActivitySummary> {
    const signatures = await getRpc(endpoint)
        .getSignaturesForAddress(AUCTION_PROGRAM_ADDRESS, {
            commitment: 'confirmed',
            limit: AUCTION_SIGNATURE_LIMIT,
        })
        .send({ abortSignal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });

    return summarizeAuctionActivity(signatures, Math.floor(Date.now() / 1000), AUCTION_SIGNATURE_LIMIT);
}

export function AuctionProgramActivityCard() {
    const { cluster, connectableUrl } = useCluster();
    const auctionProgramPath = useClusterPath({ pathname: `/address/${AUCTION_PROGRAM_ID}` });

    const direct = connectableUrl !== undefined && shouldUseDirectRpc(cluster, connectableUrl);

    const { data, error, mutate } = useSWR(
        connectableUrl && (['auction-activity', cluster, connectableUrl] as const),
        ([, keyCluster, endpoint]: readonly ['auction-activity', Cluster, ConnectableUrl]) =>
            shouldUseDirectRpc(keyCluster, endpoint)
                ? fetchAuctionActivityFromRpc(endpoint)
                : fetchAuctionActivityFromRoute(keyCluster),
        {
            revalidateIfStale: !direct,
            revalidateOnFocus: !direct,
            revalidateOnReconnect: !direct,
            shouldRetryOnError: false,
        },
    );

    const retry = useCallback(() => {
        void mutate();
    }, [mutate]);

    const errorMessage =
        error !== undefined
            ? shortenAuctionActivityError(error instanceof Error ? error.message : 'Unable to load auction activity')
            : undefined;

    return (
        <CollapsibleSection title="Auction Program Activity" collapsible={false} fill>
            {data !== undefined ? (
                <div className="flex flex-col gap-2 px-3 py-4">
                    <div className="text-3xl leading-none">
                        {formatSampledCount(data)}{' '}
                        <span className="text-base text-outer-space-300">recent sampled txs</span>
                    </div>
                    <div className="text-sm">
                        <span className="text-outer-space-300">Sample window</span> {data.sampleWindowLabel}
                    </div>
                </div>
            ) : errorMessage !== undefined ? (
                <div className="flex flex-wrap items-center justify-center gap-3 p-6 text-center text-sm">
                    Auction activity unavailable
                    <Button variant="outline" size="sm" onClick={retry}>
                        Try Again
                    </Button>
                </div>
            ) : (
                <div className="flex items-center justify-center gap-2 p-6 text-sm text-outer-space-300">
                    <span className="spinner-grow spinner-grow-sm shrink-0" role="status" />
                    Loading auction activity
                </div>
            )}
            <KeyValue label="Program" labelWidth={STATS_LABEL_WIDTH}>
                <Link className="link font-mono" href={auctionProgramPath}>
                    Auction
                </Link>
            </KeyValue>
            {data !== undefined && (
                <>
                    <KeyValue label="Sample size" labelWidth={STATS_LABEL_WIDTH}>
                        <TextValue>{formatSampledCount(data)}</TextValue>
                    </KeyValue>
                    <KeyValue label="Last hour" labelWidth={STATS_LABEL_WIDTH}>
                        <TextValue>{formatWindowCount(data.txs1h)}</TextValue>
                    </KeyValue>
                    <KeyValue label="Last 24h" labelWidth={STATS_LABEL_WIDTH}>
                        <TextValue>{formatWindowCount(data.txs24h)}</TextValue>
                    </KeyValue>
                    <KeyValue label="Failed sampled txs" labelWidth={STATS_LABEL_WIDTH}>
                        <TextValue>{formatFailedSampled(data)}</TextValue>
                    </KeyValue>
                    {data.latestBlockTime !== undefined && (
                        <KeyValue label="Latest activity" labelWidth={STATS_LABEL_WIDTH}>
                            <Timestamp unixTimestamp={data.latestBlockTime} />
                        </KeyValue>
                    )}
                </>
            )}
            {data === undefined && errorMessage !== undefined && (
                <KeyValue label="Status" labelWidth={STATS_LABEL_WIDTH}>
                    <TextValue mono={false}>{errorMessage}</TextValue>
                </KeyValue>
            )}
        </CollapsibleSection>
    );
}
