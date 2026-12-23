// @vitest-environment jsdom

import { GENESIS_HASHES } from '@entities/chain-id';
import type { UpgradeableLoaderAccountData } from '@providers/accounts';
import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';
import { Cluster } from '@utils/cluster';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const clusterState = vi.hoisted(() => ({
    cluster: 0,
    genesisHash: undefined as string | undefined,
    url: 'https://rpc.ambient.xyz',
}));

const useAnchorProgramMock = vi.hoisted(() => vi.fn());

vi.mock('@/app/providers/cluster', () => ({
    useCluster: () => clusterState,
}));

vi.mock('@entities/idl', () => ({
    getAnchorAccountIdls: vi.fn(),
    useAnchorProgram: useAnchorProgramMock,
}));

import { VerifiedBuildCard } from '../VerifiedBuildCard';

const PROGRAM_ID = new PublicKey('Auction111111111111111111111111111111111111');

const programAccountData = {
    parsed: {
        info: { programData: PublicKey.default },
        type: 'program',
    },
    programData: {
        authority: PublicKey.default,
        data: ['', 'base64'],
        slot: 1,
    },
} as unknown as UpgradeableLoaderAccountData;

describe('VerifiedBuildCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useAnchorProgramMock.mockReturnValue({ isLoading: false, program: null });
    });

    it('should render unsupported copy and skip IDL fetches on Ambient Kalgan', () => {
        clusterState.cluster = Cluster.Mainnet;
        clusterState.genesisHash = GENESIS_HASHES.AMBIENT_KALGAN;

        render(<VerifiedBuildCard data={programAccountData} pubkey={PROGRAM_ID} />);

        expect(
            screen.getByText('Verified Builds are only available on Solana Mainnet and Devnet.'),
        ).toBeInTheDocument();
        expect(useAnchorProgramMock).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    });
});
