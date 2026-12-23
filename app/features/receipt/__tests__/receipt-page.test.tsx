import { DEFAULT_SIGNATURE as SIGNATURE } from '@__fixtures__/gen';
import { GENESIS_HASHES, type GenesisHash } from '@entities/chain-id';
import { PriceStatus } from '@entities/token-price';
import { FetchStatus } from '@providers/cache';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Cluster, clusterSelection, ClusterStatus } from '@utils/cluster';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AutoRefresh } from '@/app/shared/lib/use-auto-refresh';
import { NATIVE_MINT_ADDRESS } from '@/app/shared/model/token-program';

import { formatReceiptData, type ReceiptResult } from '../model/receipt-data';

const AMBIENT_KALGAN_GENESIS = 'SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8' as GenesisHash;
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const mocks = vi.hoisted(() => ({
    cluster: 0 as Cluster,
    generateReceiptPdf: vi.fn(),
    genesisHash: undefined as GenesisHash | undefined,
    loadPdfDeps: vi.fn(),
    receiptResult: undefined as ReceiptResult | undefined,
    useTokenPrice: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@providers/cluster', () => ({
    useCluster: () => ({
        cluster: mocks.cluster,
        genesisHash: mocks.genesisHash,
        selection: clusterSelection(mocks.cluster),
        status: ClusterStatus.Connected,
    }),
}));

vi.mock('@entities/cluster', async importOriginal => {
    const actual = await importOriginal<typeof import('@entities/cluster')>();
    return {
        ...actual,
        buildExplorerLink: (_selection: unknown, pathname: string) => pathname,
        useExplorerLink: (pathname: string) => ({ link: pathname }),
    };
});

vi.mock('@utils/url', () => ({
    useClusterPath: ({ pathname }: { pathname: string }) => pathname,
}));

vi.mock('@providers/transactions', () => ({
    useFetchTransactionStatus: () => vi.fn(),
    useTransactionDetails: () => ({
        data: { transactionWithMeta: { blockTime: 1737100062 } },
        status: FetchStatus.Fetched,
    }),
    useTransactionStatus: () => ({
        data: { info: { confirmationStatus: 'finalized' } },
        status: FetchStatus.Fetched,
    }),
}));

vi.mock('@providers/transactions/parsed', () => ({
    useFetchTransactionDetails: () => vi.fn(),
}));

vi.mock('../model/use-receipt-result', () => ({
    useReceiptResult: () => ({ data: mocks.receiptResult, isLoading: false }),
}));

vi.mock('../lib/use-primary-domain', () => ({
    usePrimaryDomain: () => undefined,
}));

vi.mock('../lib/generate-receipt-pdf', () => ({
    generateReceiptPdf: (...args: unknown[]) => mocks.generateReceiptPdf(...args),
    loadPdfDeps: () => mocks.loadPdfDeps(),
}));

vi.mock('@/app/entities/token-price', async importOriginal => {
    const actual = await importOriginal<typeof import('@/app/entities/token-price')>();
    return {
        ...actual,
        useTokenPrice: (mintAddress?: string) => mocks.useTokenPrice(mintAddress),
    };
});

vi.mock('@/app/shared/lib/analytics', async importOriginal => {
    const actual = await importOriginal<typeof import('@/app/shared/lib/analytics')>();
    return {
        ...actual,
        receiptAnalytics: {
            ...actual.receiptAnalytics,
            trackDownload: vi.fn(),
            trackNoReceipt: vi.fn(),
            trackNoReceiptAutoRedirect: vi.fn(),
            trackShareCopyLink: vi.fn(),
            trackShareNative: vi.fn(),
            trackShareOnX: vi.fn(),
            trackViewTxClicked: vi.fn(),
            trackViewed: vi.fn(),
        },
    };
});

import { Receipt } from '../receipt-page';

async function captureDownloadedCsv(): Promise<string> {
    let capturedBlob: Blob | undefined;
    const createObjectURL = vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return 'blob:receipt-csv';
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    await userEvent.click(screen.getByRole('button', { name: 'CSV' }));

    expect(capturedBlob).toBeInstanceOf(Blob);
    const blob = capturedBlob;
    if (!blob) throw new Error('Expected downloaded CSV blob');
    return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error ?? new Error('Failed to read CSV blob'));
        reader.readAsText(blob);
    });
}

describe('Receipt native USD pricing and CSV/PDF exports', () => {
    beforeEach(() => {
        mocks.cluster = Cluster.Mainnet;
        mocks.genesisHash = AMBIENT_KALGAN_GENESIS;
        mocks.loadPdfDeps.mockResolvedValue({});
        mocks.generateReceiptPdf.mockResolvedValue(undefined);
        // Wrapped SOL returns $123, while an SPL token mint (USDC) returns $1.
        mocks.useTokenPrice.mockImplementation((mintAddress?: string) => {
            if (mintAddress === NATIVE_MINT_ADDRESS) return { price: 123, status: PriceStatus.Success };
            if (mintAddress === USDC_MINT) return { price: 1, status: PriceStatus.Success };
            return undefined;
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('should not apply wrapped SOL price to a 2 AMB native receipt or its CSV and PDF downloads on Ambient', async () => {
        mocks.receiptResult = {
            kind: 'ok',
            receipt: formatReceiptData(
                {
                    date: 1737100062,
                    fee: 5000,
                    receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                    sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                    total: 2_000_000_000,
                    type: 'sol',
                },
                Cluster.Mainnet,
                AMBIENT_KALGAN_GENESIS,
            ),
        };

        render(<Receipt signature={SIGNATURE} autoRefresh={AutoRefresh.Inactive} />);

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(undefined);
        expect(mocks.useTokenPrice).not.toHaveBeenCalledWith(NATIVE_MINT_ADDRESS);

        const csv = await captureDownloadedCsv();
        const [headerRow, dataRow] = csv.split('\n');
        expect(headerRow).toContain('Fee (AMB)');
        expect(dataRow).toContain(',2,AMB,,,0.000005,');
        expect(dataRow).not.toContain('246.00');
        expect(dataRow).not.toContain('USD');

        // The download popover stays open after clicking CSV, so click PDF directly if visible.
        if (!screen.queryByRole('button', { name: 'PDF' })) {
            await userEvent.click(screen.getByRole('button', { name: 'Download' }));
        }
        await userEvent.click(screen.getByRole('button', { name: 'PDF' }));

        expect(mocks.generateReceiptPdf).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ kind: 'sol' }),
            expect.objectContaining({ usdValue: undefined }),
        );
    });

    it('should suppress wrapped SOL USD conversion for wrapped native mint token receipts on Ambient', async () => {
        mocks.receiptResult = {
            kind: 'ok',
            receipt: formatReceiptData(
                {
                    date: 1737100062,
                    fee: 5000,
                    logoURI: undefined,
                    mint: NATIVE_MINT_ADDRESS,
                    receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                    sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                    symbol: 'AMB',
                    total: { amount: 2_000_000_000n, decimals: 9 },
                    type: 'token',
                },
                Cluster.Mainnet,
                AMBIENT_KALGAN_GENESIS,
            ),
        };

        render(<Receipt signature={SIGNATURE} autoRefresh={AutoRefresh.Inactive} />);

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(undefined);
        expect(mocks.useTokenPrice).not.toHaveBeenCalledWith(NATIVE_MINT_ADDRESS);

        const csv = await captureDownloadedCsv();
        const [, dataRow] = csv.split('\n');
        expect(dataRow).toContain(`,2,AMB,${NATIVE_MINT_ADDRESS},,0.000005,`);
        expect(dataRow).not.toContain('246.00');
        expect(dataRow).not.toContain('USD');
    });

    it('should still apply SPL token USD quotes on Ambient receipts', async () => {
        mocks.receiptResult = {
            kind: 'ok',
            receipt: formatReceiptData(
                {
                    date: 1737100062,
                    fee: 5000,
                    logoURI: undefined,
                    mint: USDC_MINT,
                    receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                    sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                    symbol: 'USDC',
                    total: { amount: 100_000_000n, decimals: 6 },
                    type: 'token',
                },
                Cluster.Mainnet,
                AMBIENT_KALGAN_GENESIS,
            ),
        };

        render(<Receipt signature={SIGNATURE} autoRefresh={AutoRefresh.Inactive} />);

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(USDC_MINT);

        const csv = await captureDownloadedCsv();
        expect(csv).toContain('Fee (AMB)');
        expect(csv).toContain('USDC');
        expect(csv).toContain('~100.00 USD');
    });

    it('should keep native SOL USD quotes and SOL fee headers on Solana Mainnet receipts', async () => {
        mocks.cluster = Cluster.Mainnet;
        mocks.genesisHash = GENESIS_HASHES.MAINNET;
        mocks.receiptResult = {
            kind: 'ok',
            receipt: formatReceiptData(
                {
                    date: 1737100062,
                    fee: 5000,
                    receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                    sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                    total: 2_000_000_000,
                    type: 'sol',
                },
                Cluster.Mainnet,
                GENESIS_HASHES.MAINNET,
            ),
        };

        render(<Receipt signature={SIGNATURE} autoRefresh={AutoRefresh.Inactive} />);

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(NATIVE_MINT_ADDRESS);

        const csv = await captureDownloadedCsv();
        expect(csv).toContain('Fee (SOL)');
        expect(csv).toContain(',2,SOL,,~246.00 USD,');
    });
});
