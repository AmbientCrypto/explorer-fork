import { address, defineInstructionCard, sol } from '@entities/instruction-card';
import { formatNativeUnitLabel } from '@shared/lib/brand';

import type { MoveLamportsInfo, MoveStakeInfo } from '../../lib/instruction-types';

export const MoveStakeDetailsCard = defineInstructionCard<MoveStakeInfo>({
    fields: info => [
        address('Stake Source', info.source),
        address('Stake Destination', info.destination),
        address('Authority Address', info.stakeAuthority),
        sol(formatNativeUnitLabel('Move Amount'), info.lamports),
    ],
    title: 'Stake Program: Move Stake',
});

export const MoveLamportsDetailsCard = defineInstructionCard<MoveLamportsInfo>({
    fields: info => [
        address('Source', info.source),
        address('Destination', info.destination),
        address('Authority Address', info.stakeAuthority),
        sol(formatNativeUnitLabel('Move Amount'), info.lamports),
    ],
    title: 'Stake Program: Move Lamports',
});
