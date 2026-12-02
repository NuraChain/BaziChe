import { useConnection } from '../../shared/api/connection.store.ts';
import { sayAtTable } from './notice.ts';
import Strips from './strips.component.ts';

export const draw = () => Strips();

export const begin = () =>
{
    const stopConnection = useConnection().start();
    const stopNotice = sayAtTable();

    return () =>
    {
        stopNotice();
        stopConnection();
    };
};
