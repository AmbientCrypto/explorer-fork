import { BRAND } from '@shared/lib/brand';
import { lamportsToSolString } from '@utils/index';

export function SolBalance({ lamports }: { lamports: number | bigint }) {
    return (
        <span className="whitespace-nowrap font-mono">
            {lamportsToSolString(lamports)} {BRAND.tokenSymbol}
        </span>
    );
}
