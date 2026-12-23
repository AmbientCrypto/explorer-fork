import { AMBIENT_MARK_PATH } from '@shared/lib/brand';
import { describe, expect, it } from 'vitest';

import { LOGO_SVG } from '../logo-svg';

describe('PDF receipt LOGO_SVG', () => {
    it('should embed the Ambient mark and wordmark without Solana logo markup', () => {
        expect(LOGO_SVG).toContain('viewBox="0 0 229 28"');
        expect(LOGO_SVG).toContain(AMBIENT_MARK_PATH);
        expect(LOGO_SVG).toContain('AMBIENT');
        expect(LOGO_SVG).not.toContain('#9945ff');
        expect(LOGO_SVG).not.toContain('#19fb9b');
        expect(LOGO_SVG.toLowerCase()).not.toContain('solana');
    });
});
