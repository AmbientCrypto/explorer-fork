import type { SquadsVault } from '@explorer/decoder-squads/vault-check';
import type { Address } from '@solana/kit';
import type { Cluster } from '@utils/cluster';
import useSWRImmutable from 'swr/immutable';

import { fetchSquadsMultisigLookup } from '../api/fetch-squads-multisig-lookup';

/** Finds the Squads multisig that owns a program's upgrade authority. Solana Mainnet only. */
export function useSquadsMultisigLookup(programAuthority: Address | undefined, cluster: Cluster, genesisHash?: string) {
    return useSWRImmutable<SquadsVault | null>(
        ['squadsReverseMap', programAuthority, cluster, genesisHash],
        ([_prefix, authority, currentCluster, currentGenesisHash]: [
            string,
            Address | undefined,
            Cluster,
            string | undefined,
        ]) => fetchSquadsMultisigLookup(authority, currentCluster, currentGenesisHash),
        { suspense: true },
    );
}
