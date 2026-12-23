import { DomainsCard } from '@entities/domain/server';
import { BRAND } from '@shared/lib/brand';
import getReadableTitleFromAddress, { type AddressPageMetadataProps } from '@utils/get-readable-title-from-address';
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
        description: `Domain names owned by the address ${address} on ${BRAND.networkName}`,
        title: `Domains | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function OwnedDomainsPage(props: Props) {
    const { address } = await props.params;

    return (
        <AddressTabContent>
            <DomainsCard address={address} />
        </AddressTabContent>
    );
}
