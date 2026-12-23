import {
    AUCTION_PROGRAM_LABEL as DECODER_AUCTION_PROGRAM_LABEL,
    type AuctionDecodedInstruction,
    decodeAuctionInstruction,
} from '@explorer/decoder-auction';
import type { KitInstruction, ParserProgramLabel } from '@explorer/parsers';

export const AUCTION_PROGRAM_LABEL: ParserProgramLabel = DECODER_AUCTION_PROGRAM_LABEL;

export function parseAuctionInstruction(ix: KitInstruction): AuctionDecodedInstruction | undefined {
    return decodeAuctionInstruction(ix);
}
