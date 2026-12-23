import { address, bytes, defineInstructionCard, sol } from '@entities/instruction-card';
import type { CreateAccountInfo } from '@explorer/parsers/programs/system';
import { formatNativeUnitLabel } from '@shared/lib/brand';

export const CreateDetailsCard = defineInstructionCard<CreateAccountInfo>({
    fields: info => [
        address('From Address', info.source),
        address('New Address', info.newAccount),
        sol(formatNativeUnitLabel('Transfer Amount'), info.lamports),
        bytes('Allocated Data Size', info.space),
        address('Assigned Program Id', info.owner),
    ],
    title: 'System Program: Create Account',
});
