import { address, defineInstructionCard, sol, string } from '@entities/instruction-card';
import type { TransferWithSeedInfo } from '@explorer/parsers/programs/system';
import { formatNativeUnitLabel } from '@shared/lib/brand';

export const TransferWithSeedDetailsCard = defineInstructionCard<TransferWithSeedInfo>({
    fields: info => [
        address('From Address', info.source),
        address('Destination Address', info.destination),
        address('Base Address', info.sourceBase),
        sol(formatNativeUnitLabel('Transfer Amount'), info.lamports),
        string('Seed', info.sourceSeed),
        address('Source Owner', info.sourceOwner),
    ],
    title: 'System Program: Transfer w/ Seed',
});
