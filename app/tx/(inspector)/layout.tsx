import '@/app/styles/styles.css';

import { BRAND, formatExplorerTitle } from '@shared/lib/brand';
import type { Metadata } from 'next/types';
import type React from 'react';

export const metadata: Metadata = {
    description: `Interactively inspect ${BRAND.networkName} transactions`,
    title: formatExplorerTitle('Transaction Inspector'),
};

export default function TransactionInspectorLayout({ children }: { children: React.ReactNode }) {
    return children;
}
