import { address, defineInstructionCard, text } from '@entities/instruction-card';

import type { AuctionCreditsUpdateInfo } from '../../lib/instruction-types';

export const AuctionCreditsUpdateDetailsCard = defineInstructionCard<AuctionCreditsUpdateInfo>({
    fields: info => [
        address('Vote Account', info.voteAccount),
        address('Vote Authority', info.voteAuthority),
        text('Auction Credits', info.auctionCreditsUpdate.credits.toLocaleString('en-US')),
    ],
    title: 'Vote: Auction Credits Update',
});
