import { gen } from '@__fixtures__/gen';
import { GENESIS_HASHES, type GenesisHash } from '@entities/chain-id';
import { PriceStatus } from '@entities/token-price';
import type { Account } from '@providers/accounts';
import { address } from '@solana/kit';
import { PublicKey } from '@solana/web3.js';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import { render, screen } from '@testing-library/react';
import { Cluster, ClusterStatus } from '@utils/cluster';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NATIVE_MINT_ADDRESS } from '@/app/shared/model/token-program';

import { EPOCH_NEVER_SET } from '../../lib/constants';
import type { StakeAccountInfo } from '../../lib/validators';
import { TotalRewardStatus } from '../../model/use-total-reward';

const AMBIENT_KALGAN_GENESIS = 'SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8' as GenesisHash;

const mocks = vi.hoisted(() => ({
    cluster: 0 as Cluster,
    genesisHash: undefined as GenesisHash | undefined,
    useTokenPrice: vi.fn(),
}));

vi.mock('@providers/cluster', () => ({
    useCluster: () => ({
        cluster: mocks.cluster,
        genesisHash: mocks.genesisHash,
        name: 'Mainnet',
        status: ClusterStatus.Connected,
        url: 'https://rpc.ambient.xyz',
    }),
}));

vi.mock('@entities/account', () => ({
    useRefreshAccount: () => vi.fn(),
}));

vi.mock('@entities/token-price', async importOriginal => {
    const actual = await importOriginal<typeof import('@entities/token-price')>();
    return {
        ...actual,
        useTokenPrice: (mintAddress?: string) => mocks.useTokenPrice(mintAddress),
    };
});

vi.mock('../../model/use-total-reward', async importOriginal => {
    const actual = await importOriginal<typeof import('../../model/use-total-reward')>();
    return {
        ...actual,
        useTotalReward: () => ({ status: TotalRewardStatus.Disabled }),
    };
});

vi.mock('@components/common/KitAddress', () => ({
    KitAddress: ({ address: addr }: { address: string }) => <span>{addr}</span>,
}));

vi.mock('@components/common/Epoch', () => ({
    Epoch: ({ epoch }: { epoch: bigint }) => <span>{epoch.toString()}</span>,
}));

vi.mock('@features/account', () => ({
    AccountCard: ({ children, title }: { children: React.ReactNode; title: string }) => (
        <section aria-label={title}>{children}</section>
    ),
}));

import { StakeAccountSection } from '../StakeAccountSection';

const TWO_NATIVE = 2_000_000_000;
const STAKE_PUBKEY = new PublicKey(gen.address(10));
const STAKER = address(gen.address(1));
const WITHDRAWER = address(gen.address(2));
const VOTER = address(gen.address(3));

const accountFixture: Account = {
    data: { raw: Buffer.alloc(0) },
    executable: false,
    lamports: TWO_NATIVE,
    owner: new PublicKey('Stake11111111111111111111111111111111111111'),
    pubkey: STAKE_PUBKEY,
    space: 200,
};

const stakeAccountFixture: StakeAccountInfo = {
    meta: {
        authorized: { staker: STAKER, withdrawer: WITHDRAWER },
        lockup: { custodian: SYSTEM_PROGRAM_ADDRESS, epoch: 0, unixTimestamp: 0 },
        rentExemptReserve: 2_282_880n,
    },
    stake: {
        creditsObserved: 12_345,
        delegation: {
            activationEpoch: 100n,
            deactivationEpoch: EPOCH_NEVER_SET,
            stake: BigInt(TWO_NATIVE),
            voter: VOTER,
            warmupCooldownRate: 0.09,
        },
    },
};

describe('StakeAccountSection native currency and USD pricing', () => {
    beforeEach(() => {
        mocks.cluster = Cluster.Mainnet;
        mocks.genesisHash = AMBIENT_KALGAN_GENESIS;
        // Return a price ONLY for the wrapped SOL mint.
        mocks.useTokenPrice.mockImplementation((mintAddress?: string) =>
            mintAddress === NATIVE_MINT_ADDRESS ? { price: 123, status: PriceStatus.Success } : undefined,
        );
    });

    it('should omit wrapped SOL USD conversion for a 2 AMB stake account on Ambient', () => {
        render(
            <StakeAccountSection
                account={accountFixture}
                stakeAccount={stakeAccountFixture}
                stakeAccountType="delegated"
                activation={{ active: TWO_NATIVE, inactive: 0, state: 'active' }}
            />,
        );

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(undefined);
        expect(mocks.useTokenPrice).not.toHaveBeenCalledWith(NATIVE_MINT_ADDRESS);
        expect(screen.getByText('Balance (AMB)')).toBeInTheDocument();
        expect(screen.getByText('Delegated Stake (AMB)')).toBeInTheDocument();
        expect(screen.getAllByText('2 AMB').length).toBeGreaterThan(0);
        expect(screen.queryByText('Total Value')).not.toBeInTheDocument();
        expect(screen.queryByText('246.00', { exact: false })).not.toBeInTheDocument();
        expect(screen.queryByText('$', { exact: false })).not.toBeInTheDocument();
        expect(screen.queryByText(' USD', { exact: false })).not.toBeInTheDocument();
    });

    it('should keep native SOL USD quotes and SOL labels on Solana Mainnet', () => {
        mocks.cluster = Cluster.Mainnet;
        mocks.genesisHash = GENESIS_HASHES.MAINNET;

        render(
            <StakeAccountSection
                account={accountFixture}
                stakeAccount={stakeAccountFixture}
                stakeAccountType="delegated"
                activation={{ active: TWO_NATIVE, inactive: 0, state: 'active' }}
            />,
        );

        expect(mocks.useTokenPrice).toHaveBeenCalledWith(NATIVE_MINT_ADDRESS);
        expect(screen.getByText('Balance (SOL)')).toBeInTheDocument();
        expect(screen.getByText('Total Value')).toBeInTheDocument();
        expect(screen.getAllByText('2 SOL').length).toBeGreaterThan(0);
        expect(screen.getAllByText('246.00', { exact: false }).length).toBeGreaterThan(0);
    });

    it('should render SOL labels and balances on Solana Edgenet', () => {
        mocks.cluster = Cluster.Edgenet;
        mocks.genesisHash = undefined;

        render(
            <StakeAccountSection
                account={accountFixture}
                stakeAccount={stakeAccountFixture}
                stakeAccountType="delegated"
            />,
        );

        expect(screen.getByText('Balance (SOL)')).toBeInTheDocument();
        expect(screen.getAllByText('2 SOL').length).toBeGreaterThan(0);
        expect(screen.queryByText('AMB', { exact: false })).not.toBeInTheDocument();
    });
});
