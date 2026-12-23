import { NftokenCollectionGrid } from '@features/nftoken';
import { BRAND } from '@shared/lib/brand';
import { isAddress } from '@solana/kit';
import getReadableTitleFromAddress, { type AddressPageMetadataProps } from '@utils/get-readable-title-from-address';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next/types';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export async function generateMetadata(props: AddressPageMetadataProps): Promise<Metadata> {
    const { address } = await props.params;
    return {
        description: `NFToken NFTs belonging to the collection ${address} on ${BRAND.networkName}`,
        title: `NFToken Collection NFTs | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function NFTokenCollectionPage(props: Props) {
    const { address } = await props.params;

    if (!isAddress(address)) notFound();

    return (
        <AddressTabContent>
            <NftokenCollectionGrid collection={address} />
        </AddressTabContent>
    );
}
