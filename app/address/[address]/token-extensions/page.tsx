import { BRAND } from '@shared/lib/brand';
import getReadableTitleFromAddress, { type AddressPageMetadataProps } from '@utils/get-readable-title-from-address';
import type { Metadata } from 'next/types';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

import TokenExtensionsEntriesPageClient from './page-client';

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export async function generateMetadata(props: AddressPageMetadataProps): Promise<Metadata> {
    const { address } = await props.params;
    return {
        description: `Token extensions information for address ${address} on ${BRAND.networkName}`,
        title: `Token Extensions | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function TokenExtensionsPage(props: Props) {
    const params = await props.params;
    return (
        <AddressTabContent>
            <TokenExtensionsEntriesPageClient params={params} />
        </AddressTabContent>
    );
}
