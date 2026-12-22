'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';

export function CatalogUnavailable() {
	const docs = useTranslations('docs');
	const failure = useTranslations('failure');
	const router = useRouter();
	return (
		<div className="flex flex-wrap items-center gap-3" role="status">
			<p className="text-body text-text">{docs('catalogUnavailable')}</p>
			<Button
				size="sm"
				variant="outline"
				onClick={() => {
					router.refresh();
				}}
			>
				{failure('retry')}
			</Button>
		</div>
	);
}
