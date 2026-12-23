import { BRAND } from '@shared/lib/brand';

import { AddressTabContent } from '@/app/address/[address]/AddressTabContent';

import RecentBlockhashesPageClient from './page-client';

type Props = Readonly<{
    params: Promise<{
        address: string;
    }>;
}>;

export const metadata = {
    description: `Recent blockhashes on ${BRAND.networkName}`,
    title: `Recent Blockhashes | ${BRAND.titleSuffix}`,
};

export default async function RecentBlockhashesPage(props: Props) {
    const params = await props.params;
    return (
        <AddressTabContent>
            <RecentBlockhashesPageClient params={params} />
        </AddressTabContent>
    );
}
