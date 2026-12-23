'use client';

import { isSolanaMainnetGenesis } from '@entities/chain-id/@x/domain';
import { useCluster } from '@providers/cluster';
import useSWR, { type SWRResponse } from 'swr';

import type { DomainInfo } from './types';

export function useUserSnsDomains(userAddress: string): SWRResponse<DomainInfo[], Error, { revalidateOnFocus: false }> {
    const { genesisHash } = useCluster();
    const enabled = Boolean(userAddress) && isSolanaMainnetGenesis(genesisHash);

    return useSWR(enabled ? ['user-sns-domains', userAddress] : null, ([, address]) => fetchSnsDomains(address), {
        revalidateOnFocus: false,
    });
}

type SnsResponse = {
    domains: DomainInfo[];
};

async function fetchSnsDomains(address: string): Promise<DomainInfo[]> {
    const response = await fetch(`/api/sns-domains/${address}`);
    if (!response.ok) throw new Error(`Failed to fetch SNS domains: ${response.status}`);

    const data: SnsResponse = await response.json();
    return (data.domains ?? []).sort((a, b) => a.name.localeCompare(b.name));
}
