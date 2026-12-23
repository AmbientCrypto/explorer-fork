import { AuctionDetailsCard } from '@components/instruction/auction/AuctionDetailsCard';
import { toInstructionNode } from '@entities/instruction-card';
import { isParsedInstruction } from '@entities/instruction-parser';
import { adaptParsedTransaction } from '@entities/transaction-data/lib/adapt-parsed-transaction';
import { AuctionProgramErrorRow, resolveAuctionProgramError } from '@features/transaction/ui/AuctionProgramErrorRow';
import { type ParsedInstruction, type ParsedTransaction, PublicKey, TransactionInstruction } from '@solana/web3.js';
import { render, screen, waitFor } from '@testing-library/react';
import { getTransactionInstructionError } from '@utils/program-err';
import { expect, test, vi } from 'vitest';

import { renderTxCard } from '@/app/__tests__/card-harness';
import { instructionParserDispatcher } from '@/app/tx/instruction-parser-dispatcher';
import { AUCTION_PROGRAM_ID } from '@/app/validators/accounts/auction';

vi.mock('next/navigation', () => import('@/app/__tests__/next-navigation'));

test('should render parsed auction v2 instruction details', async () => {
    const programId = new PublicKey(AUCTION_PROGRAM_ID);
    const bundleEscrow = '11111111111111111111111111111112';
    const uuid = '0190a1b2-c3d4-7e5f-8123-456789abcdef';
    const jobId = '77KbfHQ1a7bSPVXHJd7AxVq8bTWTcJQb5wp4LA4roX5';
    const parsed = {
        info: {
            accepted_output_tokens: 8,
            bundle_escrow: bundleEscrow,
            page_entries: [
                {
                    accepted_output_tokens: 8,
                    job_id: jobId,
                    posted_output_tokens: 9,
                    verdict: { name: 'verified', value: 1 },
                    verifier_claimed_bitmap: 2,
                },
            ],
            result_hash: 'result-hash-base64',
        },
        type: 'post_bundle_result_v2',
    };
    const ix = {
        parsed,
        program: 'auction',
        programId,
    } as unknown as ParsedInstruction;

    renderTxCard(<AuctionDetailsCard node={toInstructionNode({ index: 0, ix })} parsed={parsed} />);

    // waitFor's act() boundary absorbs ClusterProvider's post-mount dispatch
    await waitFor(() => {
        expect(screen.getByText('Auction: Post Bundle Result V2')).toBeInTheDocument();
    });
    expect(screen.getByText('Page Entries')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('result-hash-base64')).toBeInTheDocument();
    expect(screen.getByText(uuid)).toBeInTheDocument();
    expect(screen.getByText(`chatcmpl-${uuid}`)).toBeInTheDocument();
    expect(screen.getByLabelText('Bitmap 00000010, decimal 2; set verifier indexes 1')).toBeInTheDocument();
});

test('should render auction parsed program errors only for auction failures', () => {
    const { rerender } = render(
        <AuctionProgramErrorRow
            error={{
                code: 68,
                instructionIndex: 0,
                name: 'ClaimDeadlinePassed',
                program: 'auction',
                programId: AUCTION_PROGRAM_ID,
            }}
        />,
    );

    expect(screen.getByText('Auction Error')).toBeInTheDocument();
    expect(screen.getByText('ClaimDeadlinePassed (#68)')).toBeInTheDocument();

    rerender(
        <AuctionProgramErrorRow
            error={{
                code: 1,
                instructionIndex: 0,
                name: 'Other',
                program: 'system',
                programId: '11111111111111111111111111111111',
            }}
        />,
    );

    expect(screen.queryByText('Auction Error')).not.toBeInTheDocument();
});

test('should decode raw auction instructions via dispatcher and render in AuctionDetailsCard', async () => {
    const programId = new PublicKey(AUCTION_PROGRAM_ID);
    const miner = new PublicKey('ALhvE1Amuo4uYbg7sTpaot5T3h5ThGvuE3SQaUPjLj9T');
    const minerBalance = new PublicKey('AVqw9vWRqH3DwdSncA6HixrWHACW4vpGoMvSZBmXsVn1');
    const rawIx = new TransactionInstruction({
        data: Buffer.from([42]),
        keys: [
            { isSigner: true, isWritable: true, pubkey: miner },
            { isSigner: false, isWritable: true, pubkey: minerBalance },
        ],
        programId,
    });

    const dispatched = instructionParserDispatcher.fromTransactionInstruction(rawIx);
    expect(isParsedInstruction(dispatched)).toBe(true);
    if (!isParsedInstruction(dispatched)) throw new Error('Expected parsed auction instruction');
    expect(dispatched.program).toBe('auction');
    expect(dispatched.parsed.type).toBe('withdraw_flux_earnings');

    renderTxCard(
        <AuctionDetailsCard node={toInstructionNode({ index: 0, ix: dispatched })} parsed={dispatched.parsed} />,
    );

    await waitFor(() => {
        expect(screen.getByText('Auction: Withdraw Flux Earnings')).toBeInTheDocument();
    });
    expect(screen.getByText('Miner Balance')).toBeInTheDocument();
});

test('should render hash arrays as plain monospace text rather than address links', async () => {
    const programId = new PublicKey(AUCTION_PROGRAM_ID);
    const pageHash = 'ALhvE1Amuo4uYbg7sTpaot5T3h5ThGvuE3SQaUPjLj9T';
    const parsed = {
        info: {
            page_hashes: [pageHash],
        },
        type: 'authorize_bundle_dispute_evidence_v4',
    };
    const ix = {
        parsed,
        program: 'auction',
        programId,
    } as unknown as ParsedInstruction;

    renderTxCard(<AuctionDetailsCard node={toInstructionNode({ index: 0, ix })} parsed={parsed} />);

    await waitFor(() => {
        expect(screen.getByText('Auction: Authorize Bundle Dispute Evidence V4')).toBeInTheDocument();
    });
    expect(screen.getByText(pageHash)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: pageHash })).not.toBeInTheDocument();
});

test('should resolve auction custom program errors client-side and preserve Custom(0)', () => {
    const auctionProgramId = new PublicKey(AUCTION_PROGRAM_ID);
    const systemProgramId = new PublicKey('11111111111111111111111111111111');
    const tx = {
        message: {
            instructions: [
                { accounts: [], data: '', programId: auctionProgramId },
                { accounts: [], data: '', programId: systemProgramId },
            ],
        },
    } as unknown as ParsedTransaction;

    expect(resolveAuctionProgramError({ InstructionError: [0, { Custom: 68 }] }, tx)).toEqual({
        code: 68,
        instructionIndex: 0,
        message: 'Claim deadline has passed',
        name: 'ClaimDeadlinePassed',
        program: 'auction',
        programId: AUCTION_PROGRAM_ID,
    });
    expect(resolveAuctionProgramError({ InstructionError: [0, { Custom: 0 }] }, tx)).toEqual({
        code: 0,
        instructionIndex: 0,
        message: 'Unknown auction error',
        name: 'Unknown',
        program: 'auction',
        programId: AUCTION_PROGRAM_ID,
    });
    expect(resolveAuctionProgramError({ InstructionError: [1, { Custom: 68 }] }, tx)).toBeUndefined();
    expect(getTransactionInstructionError({ InstructionError: [0, { Custom: 0 }] })).toEqual({
        index: 0,
        message: 'custom program error: 0',
    });

    const adapted = adaptParsedTransaction({
        blockTime: 1_700_000_000n,
        meta: {
            err: { InstructionError: [0, { Custom: 68 }] },
            fee: 5_000n,
            logMessages: [],
            parsedProgramError: {
                code: 68n,
                instructionIndex: 0n,
                name: 'ClaimDeadlinePassed',
                program: 'auction',
                programId: AUCTION_PROGRAM_ID,
            },
            postBalances: [],
            preBalances: [],
        },
        slot: 100n,
        transaction: {
            message: {
                accountKeys: [],
                instructions: [],
                recentBlockhash: '11111111111111111111111111111111',
            },
            signatures: ['sig'],
        },
    });
    expect((adapted.meta as { parsedProgramError?: unknown } | null)?.parsedProgramError).toEqual({
        code: 68,
        instructionIndex: 0,
        name: 'ClaimDeadlinePassed',
        program: 'auction',
        programId: AUCTION_PROGRAM_ID,
    });
});
