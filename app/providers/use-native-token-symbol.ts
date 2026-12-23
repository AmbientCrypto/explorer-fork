import 'client-only';

import { useCluster } from '@providers/cluster';
import { getNativeTokenSymbol, isSolanaNetwork, type NativeTokenSymbol } from '@shared/lib/brand';

function useOptionalCluster(): { cluster?: number | undefined; genesisHash?: string | undefined } | undefined {
    try {
        return useCluster();
    } catch {
        return undefined;
    }
}

export function useNativeTokenSymbol(): NativeTokenSymbol {
    const clusterState = useOptionalCluster();
    return getNativeTokenSymbol(clusterState?.cluster, clusterState?.genesisHash);
}

export function useIsSolanaNetwork(): boolean {
    const clusterState = useOptionalCluster();
    return isSolanaNetwork(clusterState?.cluster, clusterState?.genesisHash);
}
