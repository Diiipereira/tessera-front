'use client';

import type { ReactNode } from 'react';
import type { GuildAccessDto } from '@/lib/types/management';
import { GuildAccessContext } from './guild-access-context';

export function GuildAccessProvider({
	access,
	children
}: {
	access: GuildAccessDto;
	children: ReactNode;
}) {
	return <GuildAccessContext.Provider value={access}>{children}</GuildAccessContext.Provider>;
}
