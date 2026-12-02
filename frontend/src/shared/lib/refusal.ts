import { ApiError } from '../api/api.ts';
import { isRefusal } from '../../../../backend/src/contract.ts';

export const refusalOf = (error: unknown) =>
    error instanceof ApiError && isRefusal(error.code) ? error.code : null;
