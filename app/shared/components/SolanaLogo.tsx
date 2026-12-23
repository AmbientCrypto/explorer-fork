import { AMBIENT_MARK_PATH, BRAND } from '@shared/lib/brand';

// Satori-compatible brand lockup used by OG image cards (no hooks).
type LogoProps = {
    id?: string;
    style?: React.CSSProperties;
    variant?: 'gradient' | 'green';
};

export const Logo = ({ style, variant = 'gradient' }: LogoProps) => {
    const markFill = variant === 'green' ? '#14F195' : 'currentColor';

    return (
        <div
            aria-label={BRAND.networkName}
            role="img"
            style={{
                alignItems: 'center',
                display: 'flex',
                gap: '10px',
                ...style,
            }}
        >
            <svg
                aria-hidden="true"
                fill={markFill}
                height="28"
                viewBox="0 0 1000 1000"
                width="28"
                xmlns="http://www.w3.org/2000/svg"
            >
                <path clipRule="evenodd" d={AMBIENT_MARK_PATH} fillRule="evenodd" />
            </svg>
            <span
                style={{
                    fontSize: '24px',
                    fontWeight: 600,
                    letterSpacing: '0.08em',
                    lineHeight: 1,
                }}
            >
                {BRAND.networkName.toUpperCase()}
            </span>
        </div>
    );
};
