import { useNativeTokenSymbol } from '@providers/use-native-token-symbol';
import { lamportsToSolString } from '@utils/index';

export function SolBalance({ lamports }: { lamports: number | bigint }) {
    const nativeSymbol = useNativeTokenSymbol();
    return (
        <span className="whitespace-nowrap font-mono">
            {lamportsToSolString(lamports)} {nativeSymbol}
        </span>
    );
}
