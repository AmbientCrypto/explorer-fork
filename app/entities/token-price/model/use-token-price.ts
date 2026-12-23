import { isSolanaMainnetGenesis } from '@entities/chain-id/@x/token-price';
import { is, nullable, number, type } from 'superstruct';
import useSWR from 'swr';

import { useCluster } from '@/app/providers/cluster';

import { PRICE_SWR_CONFIG } from './price-cache';

const PriceResponseSchema = type({
    price: nullable(number()),
});

export enum PriceStatus {
    FetchFailed,
    Loading,
    RateLimited,
    Success,
}

export type PriceResult =
    | { status: PriceStatus.FetchFailed; price: null }
    | { status: PriceStatus.Loading; price: null }
    | { status: PriceStatus.RateLimited; price: null }
    | { status: PriceStatus.Success; price: number | null };

type PriceSwrKey = ['token-price', string];

function getPriceSwrKey(genesisHash: string | undefined, mintAddress?: string): PriceSwrKey | null {
    if (!mintAddress || !isSolanaMainnetGenesis(genesisHash)) {
        return null;
    }

    return ['token-price', mintAddress];
}

async function fetchPrice([, mintAddress]: PriceSwrKey): Promise<PriceResult> {
    try {
        const response = await fetch(`/api/token-price/${mintAddress}`);

        if (!response.ok) {
            if (response.status === 429) {
                return { price: null, status: PriceStatus.RateLimited };
            }
            return { price: null, status: PriceStatus.FetchFailed };
        }

        const data = await response.json();

        if (!is(data, PriceResponseSchema)) {
            return { price: null, status: PriceStatus.FetchFailed };
        }

        return { price: data.price, status: PriceStatus.Success };
    } catch {
        return { price: null, status: PriceStatus.FetchFailed };
    }
}

export function useTokenPrice(mintAddress?: string): PriceResult | undefined {
    const { genesisHash } = useCluster();
    const swrKey = getPriceSwrKey(genesisHash, mintAddress);
    const { data, isLoading } = useSWR(swrKey, fetchPrice, PRICE_SWR_CONFIG);

    if (!swrKey) return undefined;

    if (isLoading && !data) {
        return { price: null, status: PriceStatus.Loading };
    }

    return data || { price: null, status: PriceStatus.FetchFailed };
}
