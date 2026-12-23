import { makeAccount } from '@entities/account/__fixtures__/account';
import { GENESIS_HASHES } from '@entities/chain-id';
import { TOKEN_PROGRAM_ID } from '@providers/accounts/tokens';
import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Header } from '@/app/components/Header';
import { makeNftData } from '@/app/entities/nft/__fixtures__/make-nft-data';
import { useTokenMarketData } from '@/app/features/token-market-data';
import type { Account, NFTData, TokenProgramData } from '@/app/providers/accounts';
import { useMintAccountInfo } from '@/app/providers/accounts';

const clusterState = vi.hoisted(() => ({
    genesisHash: undefined as string | undefined,
}));

vi.mock('@providers/cluster', () => ({ useCluster: () => clusterState }));
vi.mock('@components/account/AccountHeader', () => ({ AccountHeader: () => null }));
vi.mock('@/app/features/token-verification-badge', () => ({ TokenVerificationBadge: () => <div>Verification</div> }));
vi.mock('@/app/features/token-market-data', () => ({
    TokenMarketData: () => <div>Market data</div>,
    useTokenMarketData: vi.fn(),
}));
vi.mock('@/app/providers/accounts', async importOriginal => ({
    ...(await importOriginal<typeof import('@/app/providers/accounts')>()),
    useMintAccountInfo: vi.fn(),
}));
vi.mock('@/app/shared/model/token-program', () => ({
    isNativeMint: () => false,
    isTokenMintByOwner: () => true,
}));

const ADDRESS = 'So11111111111111111111111111111111111111113';

describe('Header', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clusterState.genesisHash = GENESIS_HASHES.MAINNET;
    });

    it('should show the token verification and market data for a fungible token mint on Solana Mainnet', () => {
        vi.mocked(useMintAccountInfo).mockReturnValue(mintInfo({ decimals: 6, supply: 1_000_000n }));

        render(<Header address={ADDRESS} account={makeMintAccount()} isTokenInfoLoading={false} />);

        expect(screen.getByText('Verification')).toBeInTheDocument();
        expect(screen.getByText('Market data')).toBeInTheDocument();
        expect(useTokenMarketData).toHaveBeenCalledWith(ADDRESS, true);
    });

    it('should hide the token verification and market data for an NFT mint', () => {
        vi.mocked(useMintAccountInfo).mockReturnValue(mintInfo({ decimals: 0, supply: 1n }));

        render(<Header address={ADDRESS} account={makeMintAccount(makeNftData())} isTokenInfoLoading={false} />);

        expect(screen.queryByText('Verification')).not.toBeInTheDocument();
        expect(screen.queryByText('Market data')).not.toBeInTheDocument();
        expect(useTokenMarketData).toHaveBeenCalledWith(ADDRESS, false);
    });

    it.each([
        ['Ambient Kalgan', GENESIS_HASHES.AMBIENT_KALGAN],
        ['unresolved genesisHash', undefined],
    ])('should hide Solana token verification and market data on %s', (_label, genesisHash) => {
        clusterState.genesisHash = genesisHash;
        vi.mocked(useMintAccountInfo).mockReturnValue(mintInfo({ decimals: 6, supply: 1_000_000n }));

        render(<Header address={ADDRESS} account={makeMintAccount()} isTokenInfoLoading={false} />);

        expect(screen.queryByText('Verification')).not.toBeInTheDocument();
        expect(screen.queryByText('Market data')).not.toBeInTheDocument();
        expect(useTokenMarketData).toHaveBeenCalledWith(ADDRESS, false);
    });
});

function makeMintAccount(nftData?: NFTData): Account {
    const parsed: TokenProgramData = {
        nftData,
        parsed: { info: {}, type: 'mint' } as TokenProgramData['parsed'],
        program: 'spl-token',
    };
    return makeAccount({
        data: { parsed, raw: Buffer.alloc(82) },
        lamports: 1_000_000,
        owner: TOKEN_PROGRAM_ID,
        pubkey: new PublicKey(ADDRESS),
        space: 82,
    });
}

function mintInfo({ decimals, supply }: { decimals: number; supply: bigint }) {
    return { decimals, freezeAuthority: null, isInitialized: true, mintAuthority: null, supply } as ReturnType<
        typeof useMintAccountInfo
    >;
}
