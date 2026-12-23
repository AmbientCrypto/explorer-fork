import { gen } from '@__fixtures__/gen';
import { fetchTransactionDetails } from '@entities/transaction-data';
import { SystemProgram } from '@solana/web3.js';
import { mockParsedTransactionDetails, mockTransactionStatus } from '@storybook-config/__fixtures__/transactions';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { stubRpcFetch } from '@/app/__tests__/rpc-fetch';
import { AutoRefresh } from '@/app/shared/lib/use-auto-refresh';
import { AUCTION_PROGRAM_ID } from '@/app/validators/accounts/auction';

import { DEFAULT_SIGNATURE, MOCK_RAW_TX } from '../__fixtures__/transaction';
import { withTransactionProviders } from '../__fixtures__/withTransactionProviders';
import { SummaryCard } from '../SummaryCard';

vi.mock('next/navigation', () => import('@/app/__tests__/next-navigation'));
// Exercise the real kit RPC deserializer + adaptParsedTransaction path against a stubbed fetch.
vi.unmock('@solana/kit');

const MOCK_RPC_URL = 'https://mock.rpc';
const FEE_PAYER = gen.address(1);
const BUNDLE_ESCROW = gen.address(2);
const SYSTEM_PROGRAM = SystemProgram.programId.toBase58();

const { respondWith } = stubRpcFetch();

function createFailedClaimRpcResponse(parsedProgramError?: unknown, customCode = 68) {
    return {
        blockTime: 1_778_761_079,
        meta: {
            computeUnitsConsumed: 12_345,
            err: { InstructionError: [0, { Custom: customCode }] },
            fee: 5000,
            logMessages: [
                `Program ${AUCTION_PROGRAM_ID} invoke [1]`,
                `Program ${AUCTION_PROGRAM_ID} failed: custom program error: 0x${customCode.toString(16)}`,
            ],
            ...(parsedProgramError !== undefined && { parsedProgramError }),
            postBalances: [999_995_000, 1],
            preBalances: [1_000_000_000, 1],
        },
        slot: 372_654_321,
        transaction: {
            message: {
                accountKeys: [
                    { pubkey: FEE_PAYER, signer: true, source: 'transaction', writable: true },
                    { pubkey: AUCTION_PROGRAM_ID, signer: false, source: 'transaction', writable: false },
                ],
                instructions: [
                    {
                        parsed: {
                            info: { bundle_escrow: BUNDLE_ESCROW },
                            type: 'claim_verifier_reward',
                        },
                        program: 'auction',
                        programId: AUCTION_PROGRAM_ID,
                    },
                ],
                recentBlockhash: gen.blockhash(),
            },
            signatures: [DEFAULT_SIGNATURE],
        },
        version: 0,
    };
}

async function renderSummaryFromRpc(rpcResponse: ReturnType<typeof createFailedClaimRpcResponse>, customCode = 68) {
    respondWith(rpcResponse);
    const transactionWithMeta = await fetchTransactionDetails(MOCK_RPC_URL, DEFAULT_SIGNATURE);
    expect(transactionWithMeta).not.toBeNull();

    const parsed = mockParsedTransactionDetails({ transactionWithMeta });
    const status = mockTransactionStatus({ err: { InstructionError: [0, { Custom: customCode }] } });
    const Wrapper = withTransactionProviders(
        { [DEFAULT_SIGNATURE]: parsed },
        { [DEFAULT_SIGNATURE]: status },
        { [DEFAULT_SIGNATURE]: MOCK_RAW_TX },
    );

    return render(
        <Wrapper>
            <SummaryCard signature={DEFAULT_SIGNATURE} autoRefresh={AutoRefresh.Inactive} />
        </Wrapper>,
    );
}

describe('SummaryCard auction parsedProgramError', () => {
    it('should render Auction Error row when fetchTransactionDetails receives an Ambient Auction error', async () => {
        await renderSummaryFromRpc(
            createFailedClaimRpcResponse({
                code: 68,
                instructionIndex: 0,
                name: 'ClaimDeadlinePassed',
                program: 'auction',
                programId: AUCTION_PROGRAM_ID,
            }),
        );

        expect(await screen.findByText('Auction Error')).toBeInTheDocument();
        expect(screen.getByText('ClaimDeadlinePassed (#68)')).toBeInTheDocument();
    });

    it('should decode Auction Custom(N) error client-side when RPC parsedProgramError is missing', async () => {
        await renderSummaryFromRpc(createFailedClaimRpcResponse());

        expect(await screen.findByText('Auction Error')).toBeInTheDocument();
        expect(screen.getByText('ClaimDeadlinePassed (#68)')).toBeInTheDocument();
        expect(screen.getByText('Claim deadline has passed')).toBeInTheDocument();
    });

    it('should omit Auction Error row when parsedProgramError is missing and custom code is unknown', async () => {
        await renderSummaryFromRpc(createFailedClaimRpcResponse(undefined, 999_999), 999_999);

        expect(await screen.findByText('Error')).toBeInTheDocument();
        expect(screen.queryByText('Auction Error')).not.toBeInTheDocument();
    });

    it('should omit Auction Error row for non-auction programs', async () => {
        await renderSummaryFromRpc(
            createFailedClaimRpcResponse({
                code: 1,
                instructionIndex: 0,
                name: 'Other',
                program: 'system',
                programId: SYSTEM_PROGRAM,
            }),
        );

        expect(await screen.findByText('Error')).toBeInTheDocument();
        expect(screen.queryByText('Auction Error')).not.toBeInTheDocument();
    });

    it('should ignore malformed parsedProgramError without crashing', async () => {
        await renderSummaryFromRpc(
            createFailedClaimRpcResponse(
                {
                    code: -1,
                    instructionIndex: 0,
                    name: 'ClaimDeadlinePassed',
                    program: 'auction',
                    programId: AUCTION_PROGRAM_ID,
                },
                999_999,
            ),
            999_999,
        );

        expect(await screen.findByText('Error')).toBeInTheDocument();
        expect(screen.queryByText('Auction Error')).not.toBeInTheDocument();
    });
});
