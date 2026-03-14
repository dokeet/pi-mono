import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { type Component, Text, visibleWidth } from "@mariozechner/pi-tui";
import type { Theme } from "@mariozechner/pi-coding-agent";

class WelcomeHeader implements Component {
	private theme: Theme;

	constructor(theme: Theme) {
		this.theme = theme;
	}

	invalidate(): void {}

	render(width: number): string[] {
		const t = this.theme;
		const pad = (line: string) => {
			const vis = visibleWidth(line);
			return line + " ".repeat(Math.max(0, width - vis));
		};

		const title = t.bold(t.fg("accent", " pi"));
		const hint = t.fg("muted", "Type a message to get started.") + "  " + t.fg("dim", "/ for commands");

		return [
			pad(""),
			pad(title),
			pad(""),
			pad(" " + hint),
			pad(""),
		];
	}
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", (_event, ctx) => {
		if (!ctx.hasUI) return;
		ctx.ui.setHeader((_tui, theme) => new WelcomeHeader(theme));
	});
}
