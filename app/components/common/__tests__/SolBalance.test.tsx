import { GENESIS_HASHES, type GenesisHash } from '@entities/chain-id';
import { toConnectableUrl } from '@entities/cluster';
import { type ClusterState, StateContext } from '@providers/cluster';
import { render, screen } from '@testing-library/react';
import { Cluster, clusterSelection, ClusterStatus, clusterUrl } from '@utils/cluster';
import { describe, expect, it } from 'vitest';

import { SolBalance } from '../SolBalance';

const AMBIENT_KALGAN_GENESIS = 'SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8' as GenesisHash;

function renderWithCluster(lamports: number | bigint, cluster: Cluster, genesisHash?: GenesisHash) {
    const selection = clusterSelection(cluster);
    const state: ClusterState = {
        connectableUrl: toConnectableUrl(clusterUrl(selection)),
        genesisHash,
        selection,
        status: ClusterStatus.Connected,
    };
    return render(
        <StateContext.Provider value={state}>
            <SolBalance lamports={lamports} />
        </StateContext.Provider>,
    );
}

describe('SolBalance', () => {
    it('should render lamport balances with the AMB token symbol by default instead of ◎', () => {
        const { container } = render(<SolBalance lamports={1_500_000_000n} />);

        expect(screen.getByText('1.5 AMB')).toBeInTheDocument();
        expect(container.textContent).not.toContain('◎');
        expect(container.textContent).not.toContain('SOL');
    });

    it('should render zero balances cleanly in AMB', () => {
        render(<SolBalance lamports={0} />);

        expect(screen.getByText('0 AMB')).toBeInTheDocument();
    });

    it('should display AMB on built-in Mainnet (Ambient) and SOL on Edgenet (Solana) for the same balance', () => {
        const { unmount } = renderWithCluster(2_000_000_000n, Cluster.Mainnet, AMBIENT_KALGAN_GENESIS);
        expect(screen.getByText('2 AMB')).toBeInTheDocument();
        expect(screen.queryByText('SOL', { exact: false })).not.toBeInTheDocument();
        unmount();

        const { unmount: unmountEdgenet } = renderWithCluster(2_000_000_000n, Cluster.Edgenet);
        expect(screen.getByText('2 SOL')).toBeInTheDocument();
        expect(screen.queryByText('AMB', { exact: false })).not.toBeInTheDocument();
        unmountEdgenet();

        renderWithCluster(2_000_000_000n, Cluster.Custom, GENESIS_HASHES.MAINNET);
        expect(screen.getByText('2 SOL')).toBeInTheDocument();
        expect(screen.queryByText('AMB', { exact: false })).not.toBeInTheDocument();
    });
});
