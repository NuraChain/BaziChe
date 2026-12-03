import { NotFoundError } from '@azerothjs/http';

/**
 * The answer, or a 404 when a port answered `null`: what a caller may not see is said exactly as
 * what is not there, so the two cannot be told apart from outside.
 */
export const orNotFound = <T>(answer: T | null, message: string): T =>
{
    if (answer === null)
    {
        throw new NotFoundError(message);
    }

    return answer;
};

/** `orNotFound` for the admin's pages, where nothing says what kind of thing was not there. */
export const onlyAdmin = <T>(answer: T | null) => orNotFound(answer, 'Nothing there.');
