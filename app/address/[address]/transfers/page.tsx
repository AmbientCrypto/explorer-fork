import { TokenTransfersCard } from '@components/account/history/TokenTransfersCard';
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
        description: `History of all token transfers involving the address ${address} on ${BRAND.networkName}`,
        title: `Transfers | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function TokenTransfersPage(props: Props) {
    const { address } = await props.params;

    return (
        <AddressTabContent>
            <TokenTransfersCard address={address} />
        </AddressTabContent>
    );
}
