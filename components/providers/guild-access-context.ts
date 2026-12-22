import { createContext, useContext } from 'react';
import type { GuildAccessDto } from '@/lib/types/management';

export const GuildAccessContext = createContext<GuildAccessDto | null>(null);

export function useGuildAccess(): GuildAccessDto | null {
	return useContext(GuildAccessContext);
}
