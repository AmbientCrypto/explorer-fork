import { BRAND } from '@shared/lib/brand';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

import SlotHashesPageClient from './page-client';

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export const metadata = {
    description: `Hashes of each slot on ${BRAND.networkName}`,
    title: `Slot Hashes | ${BRAND.titleSuffix}`,
};

export default async function SlotHashesPage(props: Props) {
    const params = await props.params;
    return (
        <AddressTabContent>
            <SlotHashesPageClient params={params} />
        </AddressTabContent>
    );
}
