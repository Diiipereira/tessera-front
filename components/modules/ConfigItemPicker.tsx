'use client';

import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';

export function ConfigItemPicker({
	items,
	selected,
	onSelect
}: {
	items: readonly { id: string; name: string }[];
	selected: string | null;
	onSelect: (id: string) => void;
}) {
	const t = useTranslations('guildAccess');
	if (items.length === 0) return null;
	return (
		<Field label={t('viewItem')} className="max-w-sm">
			<Select
				options={items.map((item) => ({ value: item.id, label: item.name || t('unnamedItem') }))}
				value={selected ?? ''}
				onValueChange={onSelect}
			/>
		</Field>
	);
}
