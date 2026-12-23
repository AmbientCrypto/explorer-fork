import { BRAND } from '@shared/lib/brand';

import FeatureGatesPageClient from './page-client';

export const metadata = {
    description: `Overview of the feature gates on ${BRAND.networkName}`,
    title: `Feature Gates | ${BRAND.titleSuffix}`,
};

export default function FeatureGatesPage() {
    return <FeatureGatesPageClient />;
}
