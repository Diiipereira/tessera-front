'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import type { TeamRole } from '@/lib/types/management';

export function GuildAccessNotice({ role, className }: { role?: TeamRole; className?: string }) {
	const t = useTranslations('guildAccess');
	if (role === undefined)
		return (
			<Alert variant="warning" title={t('denied')} className={className}>
				{t('deniedBody')}
			</Alert>
		);
	return (
		<Alert title={t('readOnly')} className={className}>
			{t('readOnlyBody', { role: t(`roles.${role}`) })}
		</Alert>
	);
}
