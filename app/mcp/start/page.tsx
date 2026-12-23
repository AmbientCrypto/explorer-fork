import { BRAND, formatExplorerTitle } from '@shared/lib/brand';
import type { Metadata } from 'next/types';

import McpStartPageClient from './page-client';

export const metadata: Metadata = {
    description: `Connect your MCP client to ${BRAND.explorerName} for decoded on-chain account and transaction data.`,
    title: formatExplorerTitle('Explorer MCP Server'),
};

export default function McpStartPage() {
    return <McpStartPageClient />;
}
