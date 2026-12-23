import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AmbientLogo } from '../AmbientLogo';

describe('AmbientLogo', () => {
    it('should render the Ambient Explorer accessible brand lockup', () => {
        render(<AmbientLogo />);

        expect(screen.getByRole('img', { name: 'Ambient Explorer' })).toBeInTheDocument();
        expect(screen.getByText('Ambient')).toBeInTheDocument();
        expect(screen.getByText('Explorer')).toBeInTheDocument();
    });
});
