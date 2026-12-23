import { RewardsCard } from '@components/account/RewardsCard';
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
        description: `Rewards due to the address ${address} by epoch on ${BRAND.networkName}`,
        title: `Address Rewards | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

export default async function BlockRewardsPage(props: Props) {
    const { address } = await props.params;

    return (
        <AddressTabContent>
            <RewardsCard address={address} />
        </AddressTabContent>
    );
}
