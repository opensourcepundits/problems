const FOCUSABLE = [
	'a[href]',
	'button:not([disabled])',
	'input:not([disabled]):not([type="hidden"])',
	'select:not([disabled])',
	'textarea:not([disabled])',
	'[tabindex]:not([tabindex="-1"])'
].join(',');

type DialogEntry = {
	node: HTMLElement;
	onClose?: () => void;
};

const dialogStack: DialogEntry[] = [];

function getFocusable(root: HTMLElement): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
		if (el.hasAttribute('disabled')) return false;
		if (el.getAttribute('aria-hidden') === 'true') return false;
		const style = getComputedStyle(el);
		return style.display !== 'none' && style.visibility !== 'hidden';
	});
}

export type DialogTrapOptions = {
	onClose?: () => void;
	initialFocus?: 'first' | 'container';
	restoreFocus?: boolean;
};

/**
 * Traps Tab focus inside a dialog, handles layered Escape (topmost dialog wins),
 * moves initial focus inside, and restores focus to the opener on unmount.
 */
export function dialogTrap(node: HTMLElement, options: DialogTrapOptions = {}) {
	let current = options;
	const opener =
		document.activeElement instanceof HTMLElement ? document.activeElement : null;

	const entry: DialogEntry = {
		node,
		onClose: current.onClose
	};
	dialogStack.push(entry);

	if (!node.hasAttribute('tabindex')) {
		node.setAttribute('tabindex', '-1');
	}

	const focusInitial = () => {
		if (!node.isConnected) return;
		if (current.initialFocus === 'container') {
			node.focus({ preventScroll: true });
			return;
		}
		const auto = node.querySelector<HTMLElement>('[autofocus]');
		if (auto) {
			auto.focus({ preventScroll: true });
			return;
		}
		const items = getFocusable(node);
		const target = items.find((el) => el.tabIndex >= 0) ?? items[0] ?? node;
		target.focus({ preventScroll: true });
	};

	queueMicrotask(focusInitial);

	const onKeydown = (event: KeyboardEvent) => {
		if (dialogStack[dialogStack.length - 1] !== entry) return;

		if (event.key === 'Escape' && entry.onClose) {
			event.preventDefault();
			event.stopPropagation();
			entry.onClose();
			return;
		}

		if (event.key !== 'Tab') return;
		const items = getFocusable(node);
		if (items.length === 0) {
			event.preventDefault();
			node.focus({ preventScroll: true });
			return;
		}
		const first = items[0];
		const last = items[items.length - 1];
		const active = document.activeElement as HTMLElement | null;

		if (event.shiftKey) {
			if (!active || active === first || !node.contains(active)) {
				event.preventDefault();
				last.focus();
			}
		} else if (!active || active === last || !node.contains(active)) {
			event.preventDefault();
			first.focus();
		}
	};

	window.addEventListener('keydown', onKeydown, true);

	return {
		update(next: DialogTrapOptions = {}) {
			current = next;
			entry.onClose = next.onClose;
		},
		destroy() {
			window.removeEventListener('keydown', onKeydown, true);
			const idx = dialogStack.lastIndexOf(entry);
			if (idx >= 0) dialogStack.splice(idx, 1);
			if (current.restoreFocus !== false && opener && opener.isConnected) {
				queueMicrotask(() => {
					if (opener.isConnected) opener.focus({ preventScroll: true });
				});
			}
		}
	};
}

export type RovingGroupOptions = {
	selector?: string;
	activateOnMove?: boolean;
	orientation?: 'horizontal' | 'vertical' | 'both';
};

/**
 * Implements WAI-ARIA roving tabindex + arrow-key navigation for radiogroups and menus.
 */
export function rovingGroup(node: HTMLElement, options: RovingGroupOptions = {}) {
	let current: Required<RovingGroupOptions> = {
		selector: options.selector ?? '[role="radio"], [role="menuitemradio"], [role="menuitem"]',
		activateOnMove: options.activateOnMove ?? false,
		orientation: options.orientation ?? 'both'
	};

	const getItems = () =>
		Array.from(node.querySelectorAll<HTMLElement>(current.selector)).filter(
			(el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
		);

	const syncTabIndex = () => {
		const items = getItems();
		if (!items.length) return;
		const activeIndex = Math.max(
			0,
			items.findIndex(
				(el) => el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true'
			)
		);
		items.forEach((el, index) => {
			el.tabIndex = index === activeIndex ? 0 : -1;
		});
	};

	syncTabIndex();

	const observer = new MutationObserver(syncTabIndex);
	observer.observe(node, {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: ['aria-checked', 'aria-selected', 'disabled']
	});

	const onKeydown = (event: KeyboardEvent) => {
		const items = getItems();
		if (!items.length) return;
		const target = event.target as HTMLElement | null;
		const index = target ? items.indexOf(target) : -1;
		if (index < 0) return;

		const horiz = current.orientation === 'horizontal' || current.orientation === 'both';
		const vert = current.orientation === 'vertical' || current.orientation === 'both';

		let nextIndex = -1;
		if ((horiz && event.key === 'ArrowRight') || (vert && event.key === 'ArrowDown')) {
			nextIndex = (index + 1) % items.length;
		} else if ((horiz && event.key === 'ArrowLeft') || (vert && event.key === 'ArrowUp')) {
			nextIndex = (index - 1 + items.length) % items.length;
		} else if (event.key === 'Home') {
			nextIndex = 0;
		} else if (event.key === 'End') {
			nextIndex = items.length - 1;
		}

		if (nextIndex < 0) return;
		event.preventDefault();
		items.forEach((el, i) => (el.tabIndex = i === nextIndex ? 0 : -1));
		items[nextIndex].focus();
		if (current.activateOnMove) items[nextIndex].click();
	};

	node.addEventListener('keydown', onKeydown);

	return {
		update(next: RovingGroupOptions = {}) {
			current = {
				selector: next.selector ?? '[role="radio"], [role="menuitemradio"], [role="menuitem"]',
				activateOnMove: next.activateOnMove ?? false,
				orientation: next.orientation ?? 'both'
			};
			syncTabIndex();
		},
		destroy() {
			observer.disconnect();
			node.removeEventListener('keydown', onKeydown);
		}
	};
}
