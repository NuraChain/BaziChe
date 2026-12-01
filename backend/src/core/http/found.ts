import { NotFoundError } from '@azerothjs/http';

/**
 * The answer, or a 404 when a port answered `null`: what a caller may not see is said exactly as
 * what is not there, so the two cannot be told apart from outside.
 */
export const onlyAdmin = <T>(answer: T | null) =>
{
    if (answer === null)
    {
        throw new NotFoundError('Nothing there.');
    }

    return answer;
};
