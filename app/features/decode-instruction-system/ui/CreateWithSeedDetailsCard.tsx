import { address, bytes, defineInstructionCard, sol, string } from '@entities/instruction-card';
import type { CreateAccountWithSeedInfo } from '@explorer/parsers/programs/system';
import { formatNativeUnitLabel } from '@shared/lib/brand';

export const CreateWithSeedDetailsCard = defineInstructionCard<CreateAccountWithSeedInfo>({
    fields: info => [
        address('From Address', info.source),
        address('New Address', info.newAccount),
        address('Base Address', info.base),
        string('Seed', info.seed),
        sol(formatNativeUnitLabel('Transfer Amount'), info.lamports),
        bytes('Allocated Data Size', info.space),
        address('Assigned Program Id', info.owner),
    ],
    title: 'System Program: Create Account w/ Seed',
});
