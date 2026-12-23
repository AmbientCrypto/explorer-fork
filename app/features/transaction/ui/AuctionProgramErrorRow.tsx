import { Badge } from '@components/shared/ui/badge';
import {
    AUCTION_PROGRAM_ID,
    AUCTION_PROGRAM_LABEL,
    decodeAuctionProgramError,
} from '@explorer/decoder-auction/detection';
import type { ParsedTransaction } from '@solana/web3.js';
import type { getTransactionInstructionError } from '@utils/program-err';

export type ParsedProgramError = {
    code: number;
    instructionIndex: number;
    message?: string;
    name: string;
    program: string;
    programId: string;
};

/**
 * Resolves a transaction's `InstructionError: [ixIndex, { Custom: code }]` against the
 * Ambient Auction Codama IDL error table when the failing instruction targets the Auction program.
 */
export function resolveAuctionProgramError(
    err: Parameters<typeof getTransactionInstructionError>[0],
    transaction: ParsedTransaction | undefined,
): ParsedProgramError | undefined {
    if (!err || typeof err !== 'object' || !('InstructionError' in err)) {
        return undefined;
    }
    const inner = err.InstructionError;
    if (!Array.isArray(inner) || inner.length < 2) {
        return undefined;
    }

    const instructionIndex = Number(inner[0]);
    const instructionError: unknown = inner[1];
    if (
        !Number.isInteger(instructionIndex) ||
        instructionIndex < 0 ||
        !instructionError ||
        typeof instructionError !== 'object' ||
        !('Custom' in instructionError)
    ) {
        return undefined;
    }

    const failingInstruction = transaction?.message.instructions.at(instructionIndex);
    if (!failingInstruction || failingInstruction.programId.toBase58() !== AUCTION_PROGRAM_ID) {
        return undefined;
    }

    const rawCode = (instructionError as { Custom: unknown }).Custom;
    const code = typeof rawCode === 'bigint' ? Number(rawCode) : typeof rawCode === 'number' ? rawCode : undefined;
    if (code === undefined) {
        return undefined;
    }

    const decoded = decodeAuctionProgramError(code);
    if (!decoded) {
        return undefined;
    }

    return {
        code: decoded.code,
        instructionIndex,
        message: decoded.message,
        name: decoded.name,
        program: AUCTION_PROGRAM_LABEL,
        programId: AUCTION_PROGRAM_ID,
    };
}

export function AuctionProgramErrorRow({ error }: { error?: ParsedProgramError }) {
    if (error?.program !== 'auction') {
        return undefined;
    }

    return (
        <div className="border-1 grid min-h-9 grid-cols-[clamp(100px,25%,200px)_1fr] items-baseline gap-2 border-b border-white/10 px-3 py-2.5 [border-bottom-style:solid] md:px-4">
            <div className="flex flex-wrap items-center gap-1 overflow-hidden text-sm text-outer-space-300">
                Auction Error
            </div>
            <div className="flex flex-wrap items-center gap-2 break-all font-mono text-sm text-white">
                <Badge ui="dashkit" variant="warning">
                    {error.name} (#{error.code})
                </Badge>
                {error.message ? (
                    <span className="font-sans text-xs text-outer-space-300">{error.message}</span>
                ) : undefined}
            </div>
        </div>
    );
}
