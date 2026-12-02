import { ApiError } from '../../../shared/api/api.ts';
import { isDonateRefusal } from '../../../../../backend/src/contract.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

/** The sentence for a donation the server or NuraChain would not make, or for one that never reached them. */
export function whyDonate(error: unknown, otherwise: MessageKey = 'common.actionFailed'): MessageKey
{
    if (!(error instanceof ApiError))
    {
        return whyFailed(error, otherwise);
    }

    if (error.code === 'chain-unreachable')
    {
        return 'donate.unreached';
    }

    return isDonateRefusal(error.code) ? `donate.refused.${ error.code }` : whyFailed(error, otherwise);
}

/** What a wallet short of a gift holds, in wei, as its refusal says. */
export function heldOf(error: unknown)
{
    if (!(error instanceof ApiError) || error.code !== 'donate-funds')
    {
        return null;
    }

    const held: unknown = typeof error.details === 'object' && error.details !== null ? Reflect.get(error.details, 'held') : undefined;

    return typeof held === 'string' ? held : null;
}
