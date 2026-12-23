import { Address } from '@components/common/Address';
import { AuctionJobId } from '@components/common/AuctionJobId';
import { VerifierBitmap } from '@components/common/VerifierBitmap';
import {
    InstructionCardView,
    type InstructionNode,
    ProgramField,
    UnknownDetailsCard,
} from '@entities/instruction-card';
import { PublicKey } from '@solana/web3.js';
import { camelToTitleCase, snakeToTitleCase } from '@utils/index';
import { ParsedInfo } from '@validators/index';
import React from 'react';
import { create } from 'superstruct';

import { BaseTable } from '@/app/shared/ui/Table';

type AuctionDetailsProps = {
    node: InstructionNode;
    parsed: unknown;
};

export function AuctionDetailsCard({ node, parsed }: AuctionDetailsProps) {
    try {
        const parsedInfo = create(parsed, ParsedInfo);
        return (
            <InstructionCardView node={node} title={`Auction: ${formatName(parsedInfo.type)}`}>
                <ProgramField programId={node.programId} />
                {Object.entries(parsedInfo.info).map(([key, value]) => (
                    <BaseTable.Row key={key}>
                        <BaseTable.Cell>{formatName(key)}</BaseTable.Cell>
                        <BaseTable.Cell align="right">{renderValue(key, value)}</BaseTable.Cell>
                    </BaseTable.Row>
                ))}
            </InstructionCardView>
        );
    } catch {
        // Fall through to the generic parsed-instruction view.
    }

    return <UnknownDetailsCard node={node} />;
}

function renderValue(key: string, value: unknown): React.ReactNode {
    if (value === undefined || (typeof value === 'object' && !value)) {
        return <span className="text-muted">None</span>;
    }
    if (typeof value === 'bigint') {
        return value.toLocaleString('en-US');
    }
    if (typeof value === 'number') {
        if (key.endsWith('_bitmap')) {
            return <VerifierBitmap value={value} />;
        }
        return value.toLocaleString('en-US');
    }
    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }
    if (typeof value === 'string') {
        if (key === 'job_id') {
            return <AuctionJobId value={value} />;
        }
        if (key.includes('hash') || key.includes('commitment')) {
            return <pre className="d-inline-block data-wrap mb-0 text-start">{value}</pre>;
        }
        const pubkey = isAddressField(key) ? toPubkey(value) : undefined;
        return pubkey ? <Address pubkey={pubkey} alignRight link raw /> : value;
    }
    if (Array.isArray(value)) {
        if (key === 'page_entries') {
            return <PageEntriesTable entries={value as Record<string, unknown>[]} />;
        }
        if (key === 'pricing_entries') {
            return <PricingEntriesTable entries={value as Record<string, unknown>[]} />;
        }
        if (key === 'tier_configs') {
            return <TierConfigsTable configs={value as Record<string, unknown>[]} />;
        }
        if (
            (key.includes('hash') || key.includes('commitment')) &&
            value.length > 0 &&
            value.every(item => typeof item === 'string')
        ) {
            return (
                <div className="d-inline-flex flex-column gap-1 text-start">
                    {(value as string[]).map((hash, index) => (
                        <pre className="d-inline-block data-wrap mb-0 text-start" key={`${index}-${hash}`}>
                            {hash}
                        </pre>
                    ))}
                </div>
            );
        }
        if (
            !key.includes('hash') &&
            !key.includes('commitment') &&
            value.length > 0 &&
            value.every(item => typeof item === 'string' && toPubkey(item))
        ) {
            return <AddressList values={value as string[]} />;
        }
        if (value.length === 0) {
            return <span className="text-muted">None</span>;
        }
        return <span className="font-monospace">{value.map(String).join(', ')}</span>;
    }
    if (typeof value === 'object' && 'bits' in value && 'names' in value) {
        const flags = value as { bits?: number; names?: string[] };
        const names = flags.names?.length ? flags.names.map(formatName).join(', ') : 'None';
        return (
            <span>
                {names} <span className="text-muted">({flags.bits ?? 0})</span>
            </span>
        );
    }
    if (typeof value === 'object' && 'name' in value) {
        const named = value as { name?: string; value?: number };
        return (
            <>
                <span>{formatName(named.name)}</span>
                {named.value !== undefined ? <span className="ms-2 text-muted">#{named.value}</span> : undefined}
            </>
        );
    }
    if (typeof value === 'object') {
        return <pre className="d-inline-block data-wrap mb-0 text-start">{JSON.stringify(value, undefined, 2)}</pre>;
    }
    return String(value);
}

function PageEntriesTable({ entries }: { entries: Record<string, unknown>[] }) {
    if (entries.length === 0) {
        return <span className="text-muted">None</span>;
    }
    return (
        <table className="table-sm mb-0 table">
            <thead>
                <tr>
                    <th className="text-muted">Job</th>
                    <th className="text-muted">Posted</th>
                    <th className="text-muted">Accepted</th>
                    <th className="text-muted">Verdict</th>
                    <th className="text-muted">Claimed Bitmap</th>
                </tr>
            </thead>
            <tbody>
                {entries.map((entry, index) => (
                    <tr key={index}>
                        <td>{renderValue('job_id', entry['job_id'])}</td>
                        <td>{renderValue('posted_output_tokens', entry['posted_output_tokens'])}</td>
                        <td>{renderValue('accepted_output_tokens', entry['accepted_output_tokens'])}</td>
                        <td>{renderValue('verdict', entry['verdict'])}</td>
                        <td>{renderValue('verifier_claimed_bitmap', entry['verifier_claimed_bitmap'])}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function PricingEntriesTable({ entries }: { entries: Record<string, unknown>[] }) {
    if (entries.length === 0) {
        return <span className="text-muted">None</span>;
    }
    return (
        <table className="table-sm mb-0 table">
            <thead>
                <tr>
                    <th className="text-muted">Job</th>
                    <th className="text-muted">Max Output Tokens</th>
                    <th className="text-muted">Price / Output Token</th>
                </tr>
            </thead>
            <tbody>
                {entries.map((entry, index) => (
                    <tr key={index}>
                        <td>{renderValue('job_id', entry['job_id'])}</td>
                        <td>{renderValue('max_output_tokens', entry['max_output_tokens'])}</td>
                        <td>{renderValue('price_per_output_token', entry['price_per_output_token'])}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function TierConfigsTable({ configs }: { configs: Record<string, unknown>[] }) {
    if (configs.length === 0) {
        return <span className="text-muted">None</span>;
    }
    return (
        <table className="table-sm mb-0 table">
            <thead>
                <tr>
                    <th className="text-muted">#</th>
                    <th className="text-muted">Requests</th>
                    <th className="text-muted">Context Tokens</th>
                    <th className="text-muted">Claim Window</th>
                </tr>
            </thead>
            <tbody>
                {configs.map((config, index) => (
                    <tr key={index}>
                        <td>{index}</td>
                        <td>{renderValue('requests_per_bundle', config['requests_per_bundle'])}</td>
                        <td>{renderValue('max_context_length_tokens', config['max_context_length_tokens'])}</td>
                        <td>{renderValue('claim_window_slots', config['claim_window_slots'])}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function AddressList({ values }: { values: string[] }) {
    return (
        <div className="d-inline-flex flex-column gap-1">
            {values.map((value, index) => (
                <span key={`${index}-${value}`}>
                    <Address pubkey={new PublicKey(value)} alignRight link raw />
                </span>
            ))}
        </div>
    );
}

function toPubkey(value: string): PublicKey | undefined {
    try {
        return new PublicKey(value);
    } catch {
        return undefined;
    }
}

const EXACT_ADDRESS_FIELDS = new Set([
    'auction_verifiers',
    'authority',
    'bundle_verification_dispute',
    'bundle_verifier_page',
    'config_policy',
    'coordinator',
    'funder',
    'incinerator',
    'instructions_sysvar',
    'miner',
    'miner_balance',
    'mint',
    'payer',
    'slot_hashes',
    'submitter',
]);

function isAddressField(key: string) {
    return (
        EXACT_ADDRESS_FIELDS.has(key) ||
        key.endsWith('_account') ||
        key.endsWith('_program') ||
        key.endsWith('_authority') ||
        key.endsWith('_recipient') ||
        key.endsWith('_escrow') ||
        key.endsWith('_payer') ||
        key.endsWith('_node') ||
        key.endsWith('_pubkey') ||
        key.endsWith('_mint')
    );
}

function formatName(value: string | undefined) {
    if (!value) {
        return 'Unknown';
    }
    return value.includes('_') ? snakeToTitleCase(value) : camelToTitleCase(value);
}
