import { AuctionProgramActivityCard } from '@components/AuctionProgramActivityCard';
import { createSolanaRpc } from '@solana/kit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Cluster, ClusterStatus } from '@utils/cluster';
import { SWRConfig } from 'swr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => import('@/app/__tests__/next-navigation'));

const mocks = vi.hoisted(() => ({
    cluster: {
        cluster: 0 as Cluster,
        connectableUrl: 'https://rpc.ambient.xyz',
        status: 0 as ClusterStatus,
        url: 'https://rpc.ambient.xyz',
    },
    getSignaturesForAddress: vi.fn(),
    send: vi.fn(),
}));

vi.mock('@providers/cluster', () => ({
    useCluster: () => mocks.cluster,
}));

vi.mocked(createSolanaRpc).mockImplementation(
    () => ({ getSignaturesForAddress: mocks.getSignaturesForAddress }) as never,
);

function renderCard() {
    return render(
        <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
            <AuctionProgramActivityCard />
        </SWRConfig>,
    );
}

describe('AuctionProgramActivityCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.cluster = {
            cluster: Cluster.Mainnet,
            connectableUrl: 'https://rpc.ambient.xyz',
            status: ClusterStatus.Connected,
            url: 'https://rpc.ambient.xyz',
        };
        mocks.getSignaturesForAddress.mockReturnValue({ send: mocks.send });
        mocks.send.mockResolvedValue([]);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('should load sampled activity from the cached API route for known clusters', async () => {
        const fetchMock = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    failedSampled: 1,
                    latestBlockTime: 1_717_891_200,
                    oldestBlockTime: 1_717_800_000,
                    sampleCapped: false,
                    sampleWindowLabel: 'covers 24h+',
                    sampled: 4,
                    timedSampled: 4,
                    txs1h: { complete: true, count: 2 },
                    txs24h: { complete: true, count: 3 },
                }),
                { status: 200 },
            ),
        );
        vi.stubGlobal('fetch', fetchMock);

        renderCard();

        await waitFor(() => {
            expect(screen.getByText('covers 24h+')).toBeInTheDocument();
        });
        expect(fetchMock).toHaveBeenCalledWith(
            '/api/auction-activity?cluster=0',
            expect.objectContaining({ signal: expect.any(AbortSignal) }),
        );
        expect(createSolanaRpc).not.toHaveBeenCalled();
        expect(screen.getByText('1 (25.0%)')).toBeInTheDocument();
        expect(screen.getByText('Jun 9, 2024 at 00:00:00 UTC')).toBeInTheDocument();
    });

    it('should render an empty summary cleanly when no auction transactions exist', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(
                    JSON.stringify({
                        failedSampled: 0,
                        sampleCapped: false,
                        sampleWindowLabel: 'no timestamped txs',
                        sampled: 0,
                        timedSampled: 0,
                        txs1h: { complete: true, count: 0 },
                        txs24h: { complete: true, count: 0 },
                    }),
                    { status: 200 },
                ),
            ),
        );

        renderCard();

        await waitFor(() => {
            expect(screen.getByText('no timestamped txs')).toBeInTheDocument();
        });
        expect(screen.getByText('0 (n/a)')).toBeInTheDocument();
        expect(screen.queryByText('Latest activity')).not.toBeInTheDocument();
    });

    it('should render an error state without a spinner and allow retrying', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Upstream RPC error' }), { status: 503 }))
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        failedSampled: 0,
                        sampleCapped: false,
                        sampleWindowLabel: 'no timestamped txs',
                        sampled: 0,
                        timedSampled: 0,
                        txs1h: { complete: true, count: 0 },
                        txs24h: { complete: true, count: 0 },
                    }),
                    { status: 200 },
                ),
            );
        vi.stubGlobal('fetch', fetchMock);

        renderCard();

        await waitFor(() => {
            expect(screen.getByText('Auction activity unavailable')).toBeInTheDocument();
        });
        expect(screen.getByText('Upstream RPC error')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.queryByText('Loading auction activity')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

        await waitFor(() => {
            expect(screen.getByText('no timestamped txs')).toBeInTheDocument();
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('should fall back to direct browser RPC on custom clusters', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        mocks.cluster = {
            cluster: Cluster.Custom,
            connectableUrl: 'https://custom-rpc.example',
            status: ClusterStatus.Connected,
            url: 'https://custom-rpc.example',
        };
        const now = Math.floor(Date.now() / 1000);
        mocks.send.mockResolvedValue([{ blockTime: BigInt(now - 30), err: null }]);

        renderCard();

        await waitFor(() => {
            expect(screen.getByText('covers <1m')).toBeInTheDocument();
        });
        expect(createSolanaRpc).toHaveBeenCalledWith('https://custom-rpc.example');
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
