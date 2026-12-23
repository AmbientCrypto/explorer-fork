import { address, defineInstructionCard, sol } from '@entities/instruction-card';
import { formatNativeUnitLabel } from '@shared/lib/brand';

import type { WithdrawInfo } from '../../lib/instruction-types';

export const WithdrawDetailsCard = defineInstructionCard<WithdrawInfo>({
    fields: info => [
        address('Vote Account', info.voteAccount),
        address('To Address', info.destination),
        address('Withdraw Authority', info.withdrawAuthority),
        sol(formatNativeUnitLabel('Withdraw Amount'), info.lamports),
    ],
    title: 'Vote: Withdraw',
});
