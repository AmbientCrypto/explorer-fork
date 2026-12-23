import { cn } from '@components/shared/utils';
import { AMBIENT_MARK_PATH, BRAND } from '@shared/lib/brand';

export function AmbientLogo({ className }: { className?: string }) {
    return (
        <span
            aria-label={BRAND.explorerName}
            className={cn('inline-flex select-none items-center gap-2 text-white', className)}
            role="img"
        >
            <svg
                aria-hidden="true"
                className="h-7 w-7 shrink-0 text-white"
                fill="currentColor"
                viewBox="0 0 1000 1000"
                xmlns="http://www.w3.org/2000/svg"
            >
                <path clipRule="evenodd" d={AMBIENT_MARK_PATH} fillRule="evenodd" />
            </svg>
            <span className="flex items-baseline gap-1.5 leading-none tracking-tight">
                <span className="text-lg font-semibold text-white">{BRAND.networkName}</span>
                <span className="hidden text-xs font-medium uppercase tracking-[0.14em] text-outer-space-300 xs:inline">
                    Explorer
                </span>
            </span>
        </span>
    );
}
