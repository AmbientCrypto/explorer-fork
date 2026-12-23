import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Cluster } from '@/app/utils/cluster';

import { formatReceiptData } from '../../model/receipt-data';
import { BaseReceipt } from '../BaseReceipt';

describe('BaseReceipt', () => {
    it('should show the base units of a token amount in its tooltip', async () => {
        const receipt = formatReceiptData(
            {
                date: 1737100062,
                fee: 5000,
                logoURI: undefined,
                mint: undefined,
                receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                symbol: 'USDC',
                total: { amount: 1_250_750_000n, decimals: 6 },
                type: 'token',
            },
            Cluster.Mainnet,
        );
        render(<BaseReceipt data={{ ...receipt, confirmationStatus: undefined }} />);

        await userEvent.hover(screen.getByText('1,250.75'));

        expect(await screen.findByRole('tooltip')).toHaveTextContent('1250750000 base units');
    });

    it('should show base units rather than lamports for a 6-decimal SPL token whose symbol is AMB', async () => {
        const receipt = formatReceiptData(
            {
                date: 1737100062,
                fee: 5000,
                logoURI: undefined,
                mint: 'So11111111111111111111111111111111111111112',
                receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                symbol: 'AMB',
                total: { amount: 1_250_000n, decimals: 6 },
                type: 'token',
            },
            Cluster.Mainnet,
        );
        render(<BaseReceipt data={{ ...receipt, confirmationStatus: undefined }} />);

        await userEvent.hover(screen.getByText('1.25'));

        const tooltip = await screen.findByRole('tooltip');
        expect(tooltip).toHaveTextContent('1250000 base units');
        expect(tooltip).not.toHaveTextContent('lamports');
    });

    it('should show lamports for native transfers and reflect SOL on Solana Edgenet', async () => {
        const receipt = formatReceiptData(
            {
                date: 1737100062,
                fee: 5000,
                receiver: 'UMxTDTS9cXEBVNkNmtaPKY4gZwwNrsLb6K7XiT3MnHP',
                sender: 'UM1jjYaM2Y4BDSdCw3AiELrP6HDpz62VjUHcHVJosix',
                total: 2_000_000_000,
                type: 'sol',
            },
            Cluster.Edgenet,
        );
        render(<BaseReceipt data={{ ...receipt, confirmationStatus: undefined }} />);

        expect(screen.getAllByText('SOL')).toHaveLength(2);
        await userEvent.hover(screen.getByText('2'));

        expect(await screen.findByRole('tooltip')).toHaveTextContent('2000000000 lamports');
    });
});
