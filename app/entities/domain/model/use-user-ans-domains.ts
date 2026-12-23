'use client';

import { isSolanaMainnetGenesis } from '@entities/chain-id/@x/domain';
import { useCluster } from '@providers/cluster';
import useSWR, { type SWRResponse } from 'swr';

import type { DomainInfo } from './types';

export function useUserANSDomains(userAddress: string): SWRResponse<DomainInfo[], Error, { revalidateOnFocus: false }> {
    const { genesisHash } = useCluster();
    const enabled = Boolean(userAddress) && isSolanaMainnetGenesis(genesisHash);

    return useSWR(enabled ? ['user-ans-domains', userAddress] : null, ([, address]) => fetchAnsDomains(address), {
        revalidateOnFocus: false,
    });
}

type AnsResponse = {
    domains: { address: string; name: string }[];
};

async function fetchAnsDomains(address: string): Promise<DomainInfo[]> {
    const response = await fetch(`/api/ans-domains/${address}`);
    // 503 means the server has no dedicated Solana Mainnet RPC configured for ANS; degrade cleanly
    // so SNS domains on the same card still render without an error banner.
    if (response.status === 503) return [];
    if (!response.ok) throw new Error(`Failed to fetch ANS domains: ${response.status}`);

    const data: AnsResponse = await response.json();
    return (data.domains ?? []).sort((a, b) => a.name.localeCompare(b.name));
}
