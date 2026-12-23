import { address, defineInstructionCard, sol } from '@entities/instruction-card';
import type { TransferInfo } from '@explorer/parsers/programs/system';
import { formatNativeUnitLabel } from '@shared/lib/brand';

export const TransferDetailsCard = defineInstructionCard<TransferInfo>({
    fields: info => [
        address('From Address', info.source),
        address('To Address', info.destination),
        sol(formatNativeUnitLabel('Transfer Amount'), info.lamports),
    ],
    title: 'System Program: Transfer',
});
