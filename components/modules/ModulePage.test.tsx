import { render, screen } from '@testing-library/react';
import { DoorOpen } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { GuildAccessProvider } from '@/components/providers/GuildAccessProvider';
import { Translated } from '@/tests/i18n';
import { ModulePage } from './ModulePage';

function renderPage() {
	const { container } = render(
		<ModulePage
			moduleId="welcome"
			icon={DoorOpen}
			title="Welcome"
			description="Greet whoever joins."
			enabled
			onEnabledChange={vi.fn()}
			saveBar={<div data-testid="save-bar" />}
		>
			<section />
		</ModulePage>,
		{ wrapper: Translated }
	);

	return container.firstElementChild as HTMLElement;
}

describe('ModulePage', () => {
	it('shows saved settings to a viewer and disables edit and save controls', () => {
		render(
			<GuildAccessProvider
				access={{ role: 'viewer', canEditConfiguration: false, canRemoveBot: false }}
			>
				<ModulePage
					moduleId="welcome"
					icon={DoorOpen}
					title="Welcome"
					description="Greet new members"
					enabled
					onEnabledChange={vi.fn()}
					headerAction={<button type="button">Send test</button>}
					saveBar={<button type="button">Save changes</button>}
					readOnlyNavigation={<button type="button">View another item</button>}
				>
					<input aria-label="Saved greeting" value="Hello" readOnly />
				</ModulePage>
			</GuildAccessProvider>,
			{ wrapper: Translated }
		);
		expect(screen.getByRole('alert')).toHaveTextContent('Read-only access');
		expect(screen.getByRole('textbox', { name: 'Saved greeting' })).toBeDisabled();
		expect(screen.getByRole('textbox', { name: 'Saved greeting' })).toHaveValue('Hello');
		expect(screen.getByRole('switch')).toBeDisabled();
		expect(screen.getByRole('button', { name: 'View another item' })).toBeEnabled();
		expect(screen.queryByRole('button', { name: 'Send test' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
	});

	it('fills the scroll area, so a short screen still reaches the bottom', () => {
		const root = renderPage();

		expect(root.classList.contains('min-h-full')).toBe(true);
		expect(root.classList.contains('flex-col')).toBe(true);
	});

	it('gives the free space to the sections, so the save bar lands under them', () => {
		const root = renderPage();
		const beforeTheBar = root.children[root.children.length - 2];

		expect(beforeTheBar?.classList.contains('flex-1')).toBe(true);
	});
});
