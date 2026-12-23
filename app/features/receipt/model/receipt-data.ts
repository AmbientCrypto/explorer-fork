import { truncateAddress } from '@entities/address';
import { formatTokenAmount, toUiAmount } from '@entities/token-amount';
import type { TransactionWithMeta } from '@entities/transaction-data';
import { getNativeTokenSymbol } from '@shared/lib/brand';
import { lamportsToSolString } from '@utils/index';

import { type Cluster, clusterName } from '@/app/utils/cluster';
import { displayTimestampUtc } from '@/app/utils/date';

import type { FormattedBaseReceipt, FormattedReceipt } from '../types';
import { toReceiptSource } from './receipt-source';
import { createSolTransferReceipt } from './sol-transfer';
import { createTokenTransferReceipt, type LookupTokenInfo } from './token-transfer';
import { type BaseReceipt, isTokenReceipt, type Receipt } from './types';

/**
 * Shaping a receipt out of a transaction the caller already holds.
 *
 * Universal on purpose: the receipt page runs this in the browser against the transaction its provider
 * already fetched. Anything that resolves a cluster endpoint belongs in `create-receipt.ts` instead,
 * which is server-only - a bundler follows modules rather than the exports you name, so mixing the two
 * here would pull the server cluster probe into the client bundle.
 */
export type ReceiptUnavailabilityReason = 'inner-transfers' | 'mixed-mint' | 'no-transfers';

export type ReceiptResult =
    { kind: 'ok'; receipt: FormattedReceipt } | { kind: 'unavailable'; reason: ReceiptUnavailabilityReason };

export async function extractReceiptData({
    cluster,
    genesisHash,
    lookupTokenInfo,
    tx,
}: {
    cluster: Cluster;
    genesisHash?: string | undefined;
    lookupTokenInfo: LookupTokenInfo;
    tx: TransactionWithMeta;
}): Promise<ReceiptResult> {
    const source = toReceiptSource(tx);
    const tokenOutcome = await createTokenTransferReceipt(source, lookupTokenInfo);
    if (tokenOutcome.kind === 'ok') {
        return { kind: 'ok', receipt: formatReceiptData(tokenOutcome.receipt, cluster, genesisHash) };
    }
    if (tokenOutcome.kind === 'rejected') {
        return { kind: 'unavailable', reason: tokenOutcome.reason };
    }

    const solReceipt = createSolTransferReceipt(source);
    if (solReceipt) {
        return { kind: 'ok', receipt: formatReceiptData(solReceipt, cluster, genesisHash) };
    }

    const hasInnerInstructions = source.innerInstructions.length > 0;
    return { kind: 'unavailable', reason: hasInnerInstructions ? 'inner-transfers' : 'no-transfers' };
}

export function formatReceiptData(
    receipt: Receipt,
    cluster: Cluster,
    genesisHash?: string | undefined,
): FormattedReceipt {
    const nativeSymbol = getNativeTokenSymbol(cluster, genesisHash);
    if (isTokenReceipt(receipt)) {
        const unit = receipt.symbol || 'TOKEN';
        const base = formatBaseReceipt({
            cluster,
            formatAmount: total => ({
                baseUnits: String(total.amount),
                formatted: formatTokenAmount(total),
                raw: toUiAmount(total).toNumber(),
                unit,
            }),
            nativeSymbol,
            receipt,
        });
        return { ...base, kind: 'token', logoURI: receipt.logoURI, mint: receipt.mint, symbol: receipt.symbol };
    }
    const base = formatBaseReceipt({
        cluster,
        formatAmount: lamports => ({
            baseUnits: String(lamports),
            formatted: lamportsToSolString(lamports),
            raw: lamports,
            unit: nativeSymbol,
        }),
        nativeSymbol,
        receipt,
    });
    return { ...base, kind: 'sol' };
}

function formatBaseReceipt<Total>({
    cluster,
    formatAmount,
    nativeSymbol,
    receipt,
}: {
    cluster: Cluster;
    formatAmount: (total: Total) => FormattedBaseReceipt['total'];
    nativeSymbol: string;
    receipt: BaseReceipt<Total>;
}): FormattedBaseReceipt {
    const timestamp = receipt.date * 1000;

    return {
        date: {
            timestamp,
            utc: displayTimestampUtc(timestamp, true),
        },
        fee: {
            formatted: lamportsToSolString(receipt.fee),
            raw: receipt.fee,
            unit: nativeSymbol,
        },
        memo: receipt.memo,
        network: clusterName(cluster),
        receiver: {
            address: receipt.receiver,
            truncated: truncateAddress(receipt.receiver, 5),
        },
        sender: {
            address: receipt.sender,
            truncated: truncateAddress(receipt.sender, 5),
        },
        total: formatAmount(receipt.total),
        transfers: receipt.transfers?.length
            ? receipt.transfers.map(t => ({
                  amount: formatAmount(t.total),
                  receiver: { address: t.receiver, truncated: truncateAddress(t.receiver, 5) },
                  sender: { address: t.sender, truncated: truncateAddress(t.sender, 5) },
              }))
            : undefined,
    };
}
