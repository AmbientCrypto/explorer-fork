import { DEFAULT_CUSTOM_URL, parseRpcEndpoint, type RpcEndpoint, rpcEndpoint } from './rpc-endpoint';

export enum ClusterStatus {
    Connected,
    Connecting,
    Failure,
}

export enum Cluster {
    Mainnet,
    Testnet,
    Devnet,
    Custom,
    Edgenet,
}

export const CLUSTERS = [Cluster.Mainnet, Cluster.Testnet, Cluster.Devnet, Cluster.Edgenet, Cluster.Custom];

/** Built-in clusters shown in the switcher UI. Other {@link Cluster} values stay accepted in URLs for backward compatibility. */
export const SWITCHER_CLUSTERS = [Cluster.Mainnet, Cluster.Custom] as const;

export type EnumerableCluster = Cluster.Mainnet | Cluster.Testnet | Cluster.Devnet;

/** Clusters whose feature-gate activation epochs Explorer records. Any other cluster has no history to enumerate. */
export const ENUMERABLE_CLUSTERS: readonly EnumerableCluster[] = [Cluster.Mainnet, Cluster.Testnet, Cluster.Devnet];

export function isEnumerableCluster(cluster: Cluster): cluster is EnumerableCluster {
    return (ENUMERABLE_CLUSTERS as readonly Cluster[]).includes(cluster);
}

type ClusterSlug = 'mainnet-beta' | 'testnet' | 'devnet' | 'custom' | 'edgenet';

export function clusterSlug(cluster: Cluster): ClusterSlug {
    switch (cluster) {
        case Cluster.Mainnet:
            return 'mainnet-beta';
        case Cluster.Testnet:
            return 'testnet';
        case Cluster.Devnet:
            return 'devnet';
        case Cluster.Custom:
            return 'custom';
        case Cluster.Edgenet:
            return 'edgenet';
    }
}

export function clusterName(cluster: Cluster): string {
    switch (cluster) {
        case Cluster.Mainnet:
            return 'Ambient Mainnet';
        case Cluster.Testnet:
            return 'Testnet';
        case Cluster.Devnet:
            return 'Devnet';
        case Cluster.Custom:
            return 'Custom';
        case Cluster.Edgenet:
            return 'Edgenet';
    }
}

export const MAINNET_BETA_URL = 'https://rpc.ambient.xyz';
export const TESTNET_URL = 'https://rpc.ambient.xyz';
export const DEVNET_URL = 'https://rpc.ambient.xyz';
export const EDGENET_URL = 'https://edgenet.solana.com';

// Keyed by origin: each URL constant is a bare origin, so it matches `RpcEndpoint.origin` as is.
// Standard Ambient clusters share `MAINNET_BETA_URL`, so map it explicitly to Mainnet rather than
// letting later duplicate entries overwrite it with Devnet.
const PUBLIC_ENDPOINT_CLUSTERS = new Map<string, ServerCluster>([
    [MAINNET_BETA_URL, Cluster.Mainnet],
    [EDGENET_URL, Cluster.Edgenet],
]);

/** The known cluster whose public RPC `url` points at, by origin; `undefined` for any other endpoint. */
export function clusterForPublicEndpoint(url: string): ServerCluster | undefined {
    const endpoint = parseRpcEndpoint(url);
    if (!endpoint) return undefined;
    return PUBLIC_ENDPOINT_CLUSTERS.get(endpoint.origin);
}

// Ambient RPC is the default for standard clusters unless env vars override it.
//
// Custom RPC endpoints are configured via env vars in two tiers:
//   NEXT_PUBLIC_*_RPC_URL — exposed to the browser (clusterUrl).
//   *_RPC_URL             — server-only, used by SSR / API routes (serverClusterUrl).

// Custom is the only cluster whose URL is not derivable; every other one resolves to a fixed configured
// URL and ignores a custom endpoint. Keeping the endpoint inside the Custom arm makes that the shape of
// the data, so no consumer has to re-derive "is this endpoint relevant?" for itself.
//
// `endpoint?: undefined` on the known-cluster arm lets consumers that want only `cluster` read it off a
// selection without narrowing first.
export type ClusterSelection =
    { cluster: ServerCluster; endpoint?: undefined } | { cluster: Cluster.Custom; endpoint: RpcEndpoint };

// `?.trim() ||`, not `??`: a var set to `""` or whitespace is a blank setting rather than an endpoint,
// and an empty string reaches every consumer as "no endpoint decided yet" and waits there for good.
export function clusterUrl(selection: ClusterSelection): string {
    switch (selection.cluster) {
        case Cluster.Devnet:
            return process.env.NEXT_PUBLIC_DEVNET_RPC_URL?.trim() || DEVNET_URL;
        case Cluster.Mainnet:
            return process.env.NEXT_PUBLIC_MAINNET_RPC_URL?.trim() || MAINNET_BETA_URL;
        case Cluster.Testnet:
            return process.env.NEXT_PUBLIC_TESTNET_RPC_URL?.trim() || TESTNET_URL;
        case Cluster.Edgenet:
            return process.env.NEXT_PUBLIC_EDGENET_RPC_URL?.trim() || EDGENET_URL;
        case Cluster.Custom:
            // No fallback branch: the type guarantees an endpoint here.
            return selection.endpoint.href;
    }
}

/**
 * Pairs a cluster with a URL string, for callers that hold a string rather than an `RpcEndpoint`: tests,
 * stories, raw query params. Throws on a Custom cluster with an unusable URL, so pass only literals and
 * already-validated values. Code holding a parsed endpoint should write the selection directly.
 */
export function clusterSelection(cluster: Cluster, customUrl?: string): ClusterSelection {
    if (cluster !== Cluster.Custom) return { cluster };
    return { cluster, endpoint: rpcEndpoint(customUrl ?? DEFAULT_CUSTOM_URL) };
}

// The clusters the Explorer server may resolve to an endpoint. Custom is excluded on purpose: its URL
// is client-supplied, so resolving it server-side would let a caller aim our server at any host. The
// exclusion makes that a compile error instead of a per-route runtime guard.
export type ServerCluster = Exclude<Cluster, Cluster.Custom>;

// `?.trim() ||`, not `??`: a blank env var on Vercel must fall back to the default RPC instead of
// returning 500 from server API routes such as `/api/supply` and `/api/slot-time`.
export function serverClusterUrl(cluster: ServerCluster): string {
    switch (cluster) {
        case Cluster.Devnet:
            return process.env.DEVNET_RPC_URL?.trim() || DEVNET_URL;
        case Cluster.Mainnet:
            return process.env.MAINNET_RPC_URL?.trim() || MAINNET_BETA_URL;
        case Cluster.Testnet:
            return process.env.TESTNET_RPC_URL?.trim() || TESTNET_URL;
        case Cluster.Edgenet:
            return process.env.EDGENET_RPC_URL?.trim() || EDGENET_URL;
    }
}

/**
 * Server-only Solana RPC endpoint for Solana-specific integrations (SNS, ANS, Metaplex, DAS, Solscan).
 * Never falls back to Ambient's Kalgan RPC or a client-supplied Custom URL: returns `undefined` when
 * the dedicated env var (`SOLANA_MAINNET_RPC_URL` / `SOLANA_DEVNET_RPC_URL`) is unset, blank, or not a
 * valid http(s) URL so callers fail closed without querying Kalgan or caching empty results.
 */
export function solanaServerRpcUrl(cluster: Cluster = Cluster.Mainnet): string | undefined {
    let raw: string | undefined;
    if (cluster === Cluster.Mainnet) raw = process.env.SOLANA_MAINNET_RPC_URL;
    else if (cluster === Cluster.Devnet) raw = process.env.SOLANA_DEVNET_RPC_URL;
    else return undefined;

    const trimmed = raw?.trim();
    if (!trimmed) return undefined;
    return parseRpcEndpoint(trimmed)?.href;
}

export function clusterFromSlug(slug: string): Cluster | undefined {
    return CLUSTERS.find(c => clusterSlug(c) === slug);
}

export const DEFAULT_CLUSTER = Cluster.Mainnet;
