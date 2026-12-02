import {
    AbiDecodingDataSizeTooSmallError,
    AbiDecodingZeroDataError,
    BaseError,
    ContractFunctionRevertedError,
    ContractFunctionZeroDataError,
    createPublicClient,
    ExecutionRevertedError,
    http
} from 'viem';

/**
 * A chain client with hard time limits, and whether a contract refused a call: viem alone, so
 * the browser takes it through the contract (auth.signature.ts checks a contract wallet's
 * signature with it). rpc.ts holds what turns a failure into a server error.
 */

const CHAIN_CALL_TIMEOUT_MS = 4_000;

const CHAIN_DEADLINE_MS = 2 * CHAIN_CALL_TIMEOUT_MS;

export const ONE_USE = { connection: 'close' } as const;

export function boundedTransport(rpcUrl: string)
{
    const deadline = AbortSignal.timeout(CHAIN_DEADLINE_MS);
    return http(rpcUrl, {
        timeout: CHAIN_CALL_TIMEOUT_MS,
        retryCount: 0,
        fetchFn: (input, init) => fetch(input, {
            ...init,
            headers: { ...Object.fromEntries(new Headers(init?.headers)), ...ONE_USE },
            signal: AbortSignal.any([deadline, AbortSignal.timeout(CHAIN_CALL_TIMEOUT_MS), ...(init?.signal ? [init.signal] : [])])
        })
    });
}

export function boundedClient(rpcUrl: string)
{
    return createPublicClient({
        ccipRead: false,
        transport: boundedTransport(rpcUrl)
    });
}

export function refusedByContract(error: unknown)
{
    return error instanceof BaseError && error.walk((cause) =>
        cause instanceof ExecutionRevertedError
        || (cause instanceof ContractFunctionRevertedError && cause.raw !== undefined && cause.raw !== '0x')
        || cause instanceof ContractFunctionZeroDataError
        || cause instanceof AbiDecodingZeroDataError
        || cause instanceof AbiDecodingDataSizeTooSmallError) !== null;
}
