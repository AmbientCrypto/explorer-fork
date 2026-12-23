import { BRAND } from '@shared/lib/brand';
import getReadableTitleFromAddress, { type AddressPageMetadataProps } from '@utils/get-readable-title-from-address';
import type { Metadata } from 'next/types';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

import MetaplexNFTMetadataPageClient from './page-client';

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export async function generateMetadata(props: AddressPageMetadataProps): Promise<Metadata> {
    const { address } = await props.params;
    return {
        description: `Metadata for address ${address} on ${BRAND.networkName}`,
        title: `Metadata | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function MetaplexNFTMetadataPage(props: Props) {
    const params = await props.params;
    return (
        <AddressTabContent>
            <MetaplexNFTMetadataPageClient params={params} />
        </AddressTabContent>
    );
}
