import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SolBalance } from '../SolBalance';

describe('SolBalance', () => {
    it('should render lamport balances with the AMB token symbol instead of ◎', () => {
        const { container } = render(<SolBalance lamports={1_500_000_000n} />);

        expect(screen.getByText('1.5 AMB')).toBeInTheDocument();
        expect(container.textContent).not.toContain('◎');
        expect(container.textContent).not.toContain('SOL');
    });

    it('should render zero balances cleanly in AMB', () => {
        render(<SolBalance lamports={0} />);

        expect(screen.getByText('0 AMB')).toBeInTheDocument();
    });
});
