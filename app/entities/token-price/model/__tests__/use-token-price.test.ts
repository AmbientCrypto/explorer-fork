// @vitest-environment jsdom

import { GENESIS_HASHES } from '@entities/chain-id';
import { renderHook } from '@testing-library/react';
import { Cluster } from '@utils/cluster';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubFetch } from '@/app/__tests__/rpc-fetch';
import { swrWrapper, waitForHook } from '@/app/__tests__/swr-hook';

import { PriceStatus, useTokenPrice } from '../use-token-price';

vi.mock('@/app/providers/cluster', () => ({ useCluster: vi.fn() }));

import { useCluster } from '@/app/providers/cluster';

const { fetchMock, respondWith } = stubFetch();

describe('useTokenPrice', () => {
    const wrapper = swrWrapper({ dedupingInterval: 0 });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should return undefined without fetching on Ambient Kalgan or unset genesis hash', () => {
        vi.mocked(useCluster).mockReturnValue({
            cluster: Cluster.Mainnet,
            genesisHash: GENESIS_HASHES.AMBIENT_KALGAN,
        } as ReturnType<typeof useCluster>);
        const { result: kalganResult } = renderHook(() => useTokenPrice('mint-addr'), { wrapper });
        expect(kalganResult.current).toBeUndefined();

        vi.mocked(useCluster).mockReturnValue({ cluster: Cluster.Mainnet } as ReturnType<typeof useCluster>);
        const { result: unsetResult } = renderHook(() => useTokenPrice('mint-addr'), { wrapper });
        expect(unsetResult.current).toBeUndefined();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('should fetch price on a Custom cluster with Solana mainnet genesis hash', async () => {
        vi.mocked(useCluster).mockReturnValue({
            cluster: Cluster.Custom,
            genesisHash: GENESIS_HASHES.MAINNET,
        } as ReturnType<typeof useCluster>);
        respondWith(200, { price: 1.5 });

        const { result } = renderHook(() => useTokenPrice('mint-addr'), { wrapper });

        await waitForHook(() => expect(result.current).toEqual({ price: 1.5, status: PriceStatus.Success }));
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});
