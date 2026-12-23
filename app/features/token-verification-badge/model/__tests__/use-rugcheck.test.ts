// @vitest-environment jsdom

import { GENESIS_HASHES } from '@entities/chain-id';
import { renderHook } from '@testing-library/react';
import { Cluster } from '@utils/cluster';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubFetch } from '@/app/__tests__/rpc-fetch';
import { swrWrapper, waitForHook } from '@/app/__tests__/swr-hook';

import { RugCheckStatus, useRugCheckVerification } from '../use-rugcheck';

vi.mock('@/app/providers/cluster', () => ({ useCluster: vi.fn() }));

import { useCluster } from '@/app/providers/cluster';

const { fetchMock, respondWith } = stubFetch();

describe('useRugCheckVerification', () => {
    const wrapper = swrWrapper({ dedupingInterval: 0 });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should skip fetching on Ambient Kalgan and when genesisHash is unset', () => {
        vi.mocked(useCluster).mockReturnValue({
            cluster: Cluster.Mainnet,
            genesisHash: GENESIS_HASHES.AMBIENT_KALGAN,
        } as ReturnType<typeof useCluster>);
        renderHook(() => useRugCheckVerification('mint-addr'), { wrapper });

        vi.mocked(useCluster).mockReturnValue({ cluster: Cluster.Mainnet } as ReturnType<typeof useCluster>);
        renderHook(() => useRugCheckVerification('mint-addr'), { wrapper });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('should fetch on a Custom cluster with Solana mainnet genesis hash', async () => {
        vi.mocked(useCluster).mockReturnValue({
            cluster: Cluster.Custom,
            genesisHash: GENESIS_HASHES.MAINNET,
        } as ReturnType<typeof useCluster>);
        respondWith(200, { score: 0 });

        const { result } = renderHook(() => useRugCheckVerification('mint-addr'), { wrapper });

        await waitForHook(() => expect(result.current?.status).toBe(RugCheckStatus.Success));
        expect(result.current?.verified).toBe(true);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});
