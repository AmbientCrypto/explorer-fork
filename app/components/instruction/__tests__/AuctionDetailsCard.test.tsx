import { AuctionDetailsCard } from '@components/instruction/auction/AuctionDetailsCard';
import { toInstructionNode } from '@entities/instruction-card';
import { AuctionProgramErrorRow } from '@features/transaction/ui/AuctionProgramErrorRow';
import { type ParsedInstruction, PublicKey } from '@solana/web3.js';
import { render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { renderTxCard } from '@/app/__tests__/card-harness';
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
