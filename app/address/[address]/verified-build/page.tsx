import { BRAND } from '@shared/lib/brand';
import getReadableTitleFromAddress, { type AddressPageMetadataProps } from '@utils/get-readable-title-from-address';
import type { Metadata } from 'next/types';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

import VerifiedBuildClient from './page-client';

export async function generateMetadata(props: AddressPageMetadataProps): Promise<Metadata> {
    const { address } = await props.params;
    return {
        description: `Contents of the verified build info for the program with address ${address} on ${BRAND.networkName}`,
        title: `Verified Build | ${await getReadableTitleFromAddress(props)} | ${BRAND.titleSuffix}`,
    };
}

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export default async function VerifiedBuildPage(props: Props) {
    const params = await props.params;
    return (
        <AddressTabContent>
            <VerifiedBuildClient params={params} />
        </AddressTabContent>
    );
}
