'use client';

import { AuctionProgramActivityCard } from '@components/AuctionProgramActivityCard';
import { Epoch } from '@components/common/Epoch';
import { Slot } from '@components/common/Slot';
import { LiveTransactionStatsCard, STATS_LABEL_WIDTH } from '@components/LiveTransactionStatsCard';
import { Button } from '@components/shared/ui/button';
import { CollapsibleSection } from '@components/shared/ui/collapsible-section';
import { StatsNotReady } from '@components/StatsNotReady';
import { useSupply } from '@features/supply';
import { useCluster } from '@providers/cluster';
import { StatsProvider } from '@providers/stats';
import {
    ClusterStatsStatus,
    useDashboardInfo,
    usePerformanceInfo,
    useStatsProvider,
} from '@providers/stats/solanaClusterStats';
import { useNativeTokenSymbol } from '@providers/use-native-token-symbol';
import { formatNativeUnitLabel } from '@shared/lib/brand';
import { abbreviatedNumber, lamportsToSol, slotsToHumanString } from '@utils/index';
import { percentage } from '@utils/math';
import { useClusterPath } from '@utils/url';
import { AUCTION_PROGRAM_ID } from '@validators/accounts/auction';
import Link from 'next/link';
import React from 'react';

import { Timestamp } from '@/app/components/shared/ui/timestamp';
import { KeyValue, TextValue } from '@/app/shared/ui/key-value';
import { PageContainer } from '@/app/shared/ui/page-container/PageContainer';

export default function Page() {
    return (
        <StatsProvider>
            {/* The top padding doubles the transaction page's; the bottom one adds to the root layout's 24px so the last
                section ends 80px above the footer, as on the other pages. */}
            <PageContainer className="flex flex-col gap-9 pb-14 pt-6 lg:pt-10">
                <HomeStatsCards />

                <div className="grid gap-x-6 gap-y-9 md:grid-cols-2">
                    <StatsCardBody />
                    <LiveTransactionStatsCard />
                </div>

                <AmbientExplorerSection />
            </PageContainer>
        </StatsProvider>
    );
}

const LoadingStatsCard = ({ title }: { title: string }) => {
    return (
        <div className="flex items-center justify-center gap-2 p-6 text-sm text-outer-space-300">
            <span className="spinner-grow spinner-grow-sm shrink-0" />
            {title}
        </div>
    );
};

function StatsMessage({ retry, children }: { retry?: () => void; children: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-center gap-3 p-6 text-center text-sm">
            {children}
            {retry && (
                <Button variant="outline" size="sm" onClick={retry}>
                    Try Again
                </Button>
            )}
        </div>
    );
}

function HomeStatsCards() {
    return (
        <div className="grid gap-x-6 gap-y-9 md:grid-cols-2">
            <SupplyCard />
            <AuctionProgramActivityCard />
        </div>
    );
}

function SupplyCard() {
    const supplyState = useSupply();
    const nativeSymbol = useNativeTokenSymbol();
    const supplyTitle = formatNativeUnitLabel('Circulating Supply', nativeSymbol);

    if (supplyState.kind === 'loading') {
        return (
            <CollapsibleSection title={supplyTitle} collapsible={false} fill>
                <LoadingStatsCard title="Loading supply data" />
            </CollapsibleSection>
        );
    }

    if (supplyState.kind === 'failed') {
        return (
            <CollapsibleSection title={supplyTitle} collapsible={false} fill>
                <StatsMessage retry={supplyState.retry}>Failed to fetch supply</StatsMessage>
            </CollapsibleSection>
        );
    }

    if (supplyState.kind === 'unavailable') {
        return (
            <CollapsibleSection title={supplyTitle} collapsible={false} fill>
                <StatsMessage>Supply is unavailable for this cluster</StatsMessage>
            </CollapsibleSection>
        );
    }

    const { supply } = supplyState;

    if (supply.circulating === 0n && supply.total === 0n) {
        return undefined;
    }

    const circulatingPercentage = percentage(supply.circulating, supply.total, 2).toFixed(1);

    return (
        <CollapsibleSection title={supplyTitle} collapsible={false} fill>
            <div className="flex flex-col gap-2 px-3 py-4">
                <div className="text-3xl leading-none">
                    {displayLamports(supply.circulating)}{' '}
                    <span className="text-base text-outer-space-300">/ {displayLamports(supply.total)}</span>
                </div>
                <div className="text-sm">
                    {circulatingPercentage}% <span className="text-outer-space-300">is circulating</span>
                </div>
            </div>
        </CollapsibleSection>
    );
}

function AmbientExplorerSection() {
    const auctionProgramPath = useClusterPath({ pathname: `/address/${AUCTION_PROGRAM_ID}` });
    const inspectorPath = useClusterPath({ pathname: '/tx/inspector' });

    return (
        <CollapsibleSection title="Ambient On-Chain Data" collapsible={false}>
            <KeyValue label="Auction program" labelWidth={STATS_LABEL_WIDTH}>
                <Link className="link font-mono" href={auctionProgramPath}>
                    Ambient Auction Program
                </Link>
            </KeyValue>
            <KeyValue label="Parsed accounts" labelWidth={STATS_LABEL_WIDTH}>
                <TextValue mono={false}>Bundle escrows, verifier pages, config policy</TextValue>
            </KeyValue>
            <KeyValue label="Parsed transactions" labelWidth={STATS_LABEL_WIDTH}>
                <Link className="link" href={inspectorPath}>
                    Auction instructions and errors
                </Link>
            </KeyValue>
            <KeyValue label="Reward model" labelWidth={STATS_LABEL_WIDTH}>
                <TextValue mono={false}>Ambient LStake auction rewards</TextValue>
            </KeyValue>
        </CollapsibleSection>
    );
}

function displayLamports(value: number | bigint) {
    return abbreviatedNumber(lamportsToSol(value));
}

function StatsCardBody() {
    const { setActive } = useStatsProvider();
    const { cluster } = useCluster();

    React.useEffect(() => {
        setActive(true);
        return () => setActive(false);
    }, [setActive, cluster]);

    return (
        <CollapsibleSection title="Live Cluster Stats" collapsible={false} fill>
            <ClusterStatsRows />
        </CollapsibleSection>
    );
}

function ClusterStatsRows() {
    const dashboardInfo = useDashboardInfo();
    const performanceInfo = usePerformanceInfo();

    if (performanceInfo.status !== ClusterStatsStatus.Ready || dashboardInfo.status !== ClusterStatsStatus.Ready) {
        const error =
            performanceInfo.status === ClusterStatsStatus.Error || dashboardInfo.status === ClusterStatsStatus.Error;
        return <StatsNotReady error={error} />;
    }

    const { msPerSlot_1h, msPerSlot_1min, epochInfo, blockTime } = dashboardInfo;
    const { slotIndex, slotsInEpoch } = epochInfo;
    const epochProgress = `${percentage(slotIndex, slotsInEpoch, 2).toFixed(1)}%`;
    const epochTimeRemaining = slotsToHumanString(Number(slotsInEpoch - slotIndex), msPerSlot_1h);
    const { blockHeight, absoluteSlot } = epochInfo;

    return (
        <>
            <KeyValue label="Slot" labelWidth={STATS_LABEL_WIDTH}>
                <Slot slot={absoluteSlot} link />
            </KeyValue>
            {blockHeight !== undefined && (
                <KeyValue label="Block height" labelWidth={STATS_LABEL_WIDTH}>
                    <Slot slot={blockHeight} />
                </KeyValue>
            )}
            {blockTime && (
                <KeyValue label="Cluster time" labelWidth={STATS_LABEL_WIDTH}>
                    <Timestamp unixTimestamp={Math.floor(blockTime / 1000)} />
                </KeyValue>
            )}
            {msPerSlot_1min !== undefined && (
                <KeyValue label="Slot time (1min average)" labelWidth={STATS_LABEL_WIDTH}>
                    <TextValue mono={false}>{msPerSlot_1min}ms</TextValue>
                </KeyValue>
            )}
            <KeyValue label="Slot time (1hr average)" labelWidth={STATS_LABEL_WIDTH}>
                <TextValue mono={false}>{msPerSlot_1h}ms</TextValue>
            </KeyValue>
            <KeyValue label="Epoch" labelWidth={STATS_LABEL_WIDTH}>
                <Epoch epoch={epochInfo.epoch} link />
            </KeyValue>
            <KeyValue label="Epoch progress" labelWidth={STATS_LABEL_WIDTH}>
                <TextValue mono={false}>{epochProgress}</TextValue>
            </KeyValue>
            <KeyValue label="Epoch time remaining (approx.)" labelWidth={STATS_LABEL_WIDTH}>
                <TextValue mono={false}>~{epochTimeRemaining}</TextValue>
            </KeyValue>
        </>
    );
}
