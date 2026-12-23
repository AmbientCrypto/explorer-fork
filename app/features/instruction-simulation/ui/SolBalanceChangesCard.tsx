import { Address } from '@components/common/Address';
import { BalanceDelta } from '@components/common/BalanceDelta';
import { SolBalance } from '@components/common/SolBalance';
import { useNativeTokenSymbol } from '@providers/use-native-token-symbol';
import { formatNativeUnitLabel, type NativeTokenSymbol } from '@shared/lib/brand';
import { useMemo } from 'react';

import { Badge } from '@/app/components/shared/ui/badge';
import { GridTableCard, type GridTableColumn } from '@/app/shared/ui/grid-table';

import type { SolBalanceChange } from '../lib/types';

function buildColumns(
    nativeSymbol: NativeTokenSymbol,
): ReadonlyArray<GridTableColumn<{ change: SolBalanceChange; index: number }>> {
    return [
        {
            header: '#',
            render: ({ index }) => (
                <Badge ui="dashkit" variant="info" className="mr-[3px]">
                    {index + 1}
                </Badge>
            ),
        },
        {
            header: 'Address',
            render: ({ change }) => <Address pubkey={change.pubkey} link fetchTokenLabelInfo />,
        },
        {
            header: formatNativeUnitLabel('Change', nativeSymbol),
            render: ({ change }) => <BalanceDelta delta={change.delta} isSol />,
        },
        {
            header: formatNativeUnitLabel('Post Balance', nativeSymbol),
            render: ({ change }) => <SolBalance lamports={BigInt(change.postBalance.toString())} />,
        },
    ];
}

export function SolBalanceChangesCard({ balanceChanges }: { balanceChanges: SolBalanceChange[] }) {
    const nativeSymbol = useNativeTokenSymbol();
    const columns = useMemo(() => buildColumns(nativeSymbol), [nativeSymbol]);
    const rows = balanceChanges.map((change, index) => ({ change, index }));

    return (
        <GridTableCard
            title={`${nativeSymbol} Balance Changes`}
            ariaLabel={`${nativeSymbol} balance changes`}
            gridTemplate="grid-cols-[auto_1fr_auto_auto]"
            columns={columns}
            rows={rows}
            getRowKey={({ change }) => change.pubkey.toBase58()}
        />
    );
}
