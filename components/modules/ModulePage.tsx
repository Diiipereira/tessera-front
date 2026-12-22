'use client';

import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { GuildAccessNotice } from '@/components/layout/GuildAccessNotice';
import { useGuildAccess } from '@/components/providers/guild-access-context';
import { Link } from '@/components/ui/Link';
import type { ReactNode } from 'react';
import { Switch } from '@/components/ui/Switch';
import { docsHref } from '@/lib/docs/route';
import { toLocale } from '@/lib/locale';
import type { ModuleId } from '@/lib/types/modules';
import { cn } from '@/lib/utils/cn';

type ModulePageProps = {
	moduleId: ModuleId;
	icon: LucideIcon;
	title: string;
	description: string;
	enabled: boolean;
	onEnabledChange: (enabled: boolean) => void;
	headerAction?: ReactNode;
	viewAction?: ReactNode;
	readOnlyNavigation?: ReactNode;
	aside?: ReactNode;
	saveBar?: ReactNode;
	children: ReactNode;
	editingLocked?: boolean;
};

export function ModulePage({
	moduleId,
	icon: Icon,
	title,
	description,
	enabled,
	onEnabledChange,
	headerAction,
	viewAction,
	readOnlyNavigation,
	aside,
	saveBar,
	editingLocked = false,
	children
}: ModulePageProps) {
	const t = useTranslations('modules');
	const locale = toLocale(useLocale());
	const access = useGuildAccess();
	const readOnly = access?.canEditConfiguration === false;

	return (
		<div className="flex min-h-full w-full flex-col p-6 sm:p-8">
			<header className="flex flex-wrap items-start gap-4">
				<span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-subtle">
					<Icon className="size-5 text-primary" aria-hidden="true" />
				</span>

				<div className="min-w-60 flex-1">
					<h1 className="text-h1">{title}</h1>
					<p className="text-body text-pretty text-text-muted">{description}</p>
				</div>

				<div className="flex shrink-0 items-center gap-4">
					{viewAction}
					{readOnly ? null : headerAction}
					<Link
						href={docsHref(locale, `modules/${moduleId}`)}
						className="relative flex items-center gap-1 text-body-sm text-link no-underline before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] hover:text-link-hover"
					>
						{t('help')}
						<ArrowUpRight className="size-3.5" aria-hidden="true" />
					</Link>
					<Switch
						checked={enabled}
						disabled={editingLocked || readOnly}
						onCheckedChange={onEnabledChange}
						label={enabled ? t('enabled') : t('disabled')}
					/>
				</div>
			</header>

			{readOnly ? (
				<div className="mt-6 flex flex-col gap-4">
					<GuildAccessNotice role={access.role} />
					{readOnlyNavigation}
				</div>
			) : null}

			<fieldset
				disabled={readOnly}
				className={cn(
					'mt-6 flex-1 gap-6',
					aside ? 'grid xl:grid-cols-[minmax(0,1fr)_440px]' : 'flex flex-col'
				)}
			>
				<div
					inert={editingLocked}
					aria-busy={editingLocked}
					className={cn('flex min-w-0 flex-col gap-6', !enabled && 'opacity-75')}
				>
					{children}
				</div>

				{aside ? <aside className="min-w-0 xl:sticky xl:top-6 xl:self-start">{aside}</aside> : null}
			</fieldset>

			{readOnly ? null : saveBar}
		</div>
	);
}
