import { Epoch } from '@components/common/Epoch';
import { SolBalance } from '@components/common/SolBalance';
import { useNativeTokenSymbol } from '@providers/use-native-token-symbol';
import { formatNativeUnitLabel, type NativeTokenSymbol } from '@shared/lib/brand';
import type { StakeHistoryEntry, SysvarStakeHistoryAccount } from '@validators/accounts/sysvar';
import { useMemo } from 'react';

import { GridTableCard, type GridTableColumn } from '@/app/shared/ui/grid-table';

function buildColumns(nativeSymbol: NativeTokenSymbol): ReadonlyArray<GridTableColumn<StakeHistoryEntry>> {
    return [
        {
            cell: { font: 'mono' },
            header: 'Epoch',
            render: entry => <Epoch epoch={entry.epoch} link />,
        },
        {
            cell: { font: 'mono' },
            header: formatNativeUnitLabel('Effective', nativeSymbol),
            render: entry => <SolBalance lamports={entry.stakeHistory.effective} />,
        },
        {
            cell: { font: 'mono' },
            header: formatNativeUnitLabel('Activating', nativeSymbol),
            render: entry => <SolBalance lamports={entry.stakeHistory.activating} />,
        },
        {
            cell: { font: 'mono' },
            header: formatNativeUnitLabel('Deactivating', nativeSymbol),
            render: entry => <SolBalance lamports={entry.stakeHistory.deactivating} />,
        },
    ];
}

export function StakeHistoryCard({ sysvarAccount }: { sysvarAccount: SysvarStakeHistoryAccount }) {
    const nativeSymbol = useNativeTokenSymbol();
    const columns = useMemo(() => buildColumns(nativeSymbol), [nativeSymbol]);

    return (
        <GridTableCard
            title="Stake History"
            ariaLabel="Stake history"
            gridTemplate="grid-cols-[auto_1fr_1fr_1fr]"
            columns={columns}
            rows={sysvarAccount.info}
            getRowKey={entry => entry.epoch}
            empty="No stake history found"
            mobile="stack"
        />
    );
}
