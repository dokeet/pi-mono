import type { AssistantMessage } from "@mariozechner/pi-ai";
import { Container, Markdown, type MarkdownTheme, Spacer, Text } from "@mariozechner/pi-tui";
import { getMarkdownTheme, theme } from "../theme/theme.js";

const SMOOTH_CHARS_PER_TICK = 15;
const SMOOTH_TICK_MS = 8;

export class AssistantMessageComponent extends Container {
	private contentContainer: Container;
	private hideThinkingBlock: boolean;
	private markdownTheme: MarkdownTheme;
	private lastMessage?: AssistantMessage;

	private revealedTextLength = 0;
	private targetTextLength = 0;
	private smoothTimer: ReturnType<typeof setInterval> | undefined;
	private onRequestRender?: () => void;
	private isFinalized = false;

	constructor(
		message?: AssistantMessage,
		hideThinkingBlock = false,
		markdownTheme: MarkdownTheme = getMarkdownTheme(),
		onRequestRender?: () => void,
	) {
		super();

		this.hideThinkingBlock = hideThinkingBlock;
		this.markdownTheme = markdownTheme;
		this.onRequestRender = onRequestRender;

		this.contentContainer = new Container();
		this.addChild(this.contentContainer);

		if (message) {
			this.updateContent(message);
		}
	}

	override invalidate(): void {
		super.invalidate();
		if (this.lastMessage) {
			this.rebuildContent(this.lastMessage, this.isFinalized ? undefined : this.revealedTextLength);
		}
	}

	setHideThinkingBlock(hide: boolean): void {
		this.hideThinkingBlock = hide;
	}

	finalize(): void {
		this.isFinalized = true;
		this.stopSmoothing();
		if (this.lastMessage) {
			this.rebuildContent(this.lastMessage);
		}
	}

	updateContent(message: AssistantMessage): void {
		this.lastMessage = message;

		if (this.isFinalized) {
			this.rebuildContent(message);
			return;
		}

		this.targetTextLength = this.getTotalTextLength(message);

		if (!this.smoothTimer && this.revealedTextLength < this.targetTextLength) {
			this.smoothTimer = setInterval(() => {
				this.revealedTextLength = Math.min(this.revealedTextLength + SMOOTH_CHARS_PER_TICK, this.targetTextLength);
				if (this.lastMessage) {
					this.rebuildContent(this.lastMessage, this.revealedTextLength);
				}
				this.onRequestRender?.();

				if (this.revealedTextLength >= this.targetTextLength) {
					this.stopSmoothing();
				}
			}, SMOOTH_TICK_MS);
		}

		this.rebuildContent(message, this.revealedTextLength);
	}

	private stopSmoothing(): void {
		if (this.smoothTimer) {
			clearInterval(this.smoothTimer);
			this.smoothTimer = undefined;
		}
	}

	private getTotalTextLength(message: AssistantMessage): number {
		let len = 0;
		for (const c of message.content) {
			if (c.type === "text") len += c.text.length;
			else if (c.type === "thinking") len += c.thinking.length;
		}
		return len;
	}

	private truncateMessageContent(message: AssistantMessage, maxLen: number): AssistantMessage {
		let remaining = maxLen;
		const content = [];
		for (const c of message.content) {
			if (c.type === "text") {
				if (remaining <= 0) break;
				const rawTruncated = c.text.slice(0, remaining);
				const truncated =
					rawTruncated.length < c.text.length ? this.getRenderableStreamingSlice(c.text, remaining) : rawTruncated;
				remaining -= rawTruncated.length;
				content.push({ ...c, text: truncated });
			} else if (c.type === "thinking") {
				if (remaining <= 0) break;
				const rawTruncated = c.thinking.slice(0, remaining);
				const truncated =
					rawTruncated.length < c.thinking.length
						? this.getRenderableStreamingSlice(c.thinking, remaining)
						: rawTruncated;
				remaining -= rawTruncated.length;
				content.push({ ...c, thinking: truncated });
			} else {
				content.push(c);
			}
		}
		return { ...message, content };
	}

	private getRenderableStreamingSlice(text: string, maxLen: number): string {
		const slice = text.slice(0, maxLen);
		const lastNewline = slice.lastIndexOf("\n");
		if (lastNewline === -1) {
			return this.shouldRenderPartialLine(slice) ? slice : "";
		}

		const completedLines = slice.slice(0, lastNewline + 1);
		const partialLine = slice.slice(lastNewline + 1);
		if (!partialLine) {
			return completedLines;
		}

		return this.shouldRenderPartialLine(partialLine) ? completedLines + partialLine : completedLines;
	}

	private shouldRenderPartialLine(line: string): boolean {
		const trimmed = line.trim();
		if (!trimmed) {
			return false;
		}

		if (
			/^#{1,6}$/u.test(trimmed) ||
			/^>{1,}$/u.test(trimmed) ||
			/^[-+*]$/u.test(trimmed) ||
			/^\d+[.)]$/u.test(trimmed) ||
			/^[-*_]{2,}$/u.test(trimmed) ||
			/^`{1,}$/u.test(trimmed) ||
			/^~{1,}$/u.test(trimmed) ||
			/^(`{3,}|~{3,})[^\s`~]*$/u.test(trimmed) ||
			/^\|?[-:\s|]+$/u.test(trimmed)
		) {
			return false;
		}

		return true;
	}

	private rebuildContent(message: AssistantMessage, maxTextLen?: number): void {
		const msg = maxTextLen !== undefined ? this.truncateMessageContent(message, maxTextLen) : message;

		this.contentContainer.clear();

		const hasVisibleContent = msg.content.some(
			(c) => (c.type === "text" && c.text.trim()) || (c.type === "thinking" && c.thinking.trim()),
		);

		if (hasVisibleContent) {
			this.contentContainer.addChild(new Spacer(1));
		}

		for (let i = 0; i < msg.content.length; i++) {
			const content = msg.content[i];
			if (content.type === "text" && content.text.trim()) {
				this.contentContainer.addChild(new Markdown(content.text.trim(), 1, 0, this.markdownTheme));
			} else if (content.type === "thinking" && content.thinking.trim()) {
				const hasVisibleContentAfter = msg.content
					.slice(i + 1)
					.some((c) => (c.type === "text" && c.text.trim()) || (c.type === "thinking" && c.thinking.trim()));

				if (this.hideThinkingBlock) {
					this.contentContainer.addChild(new Text(theme.italic(theme.fg("thinkingText", "Thinking...")), 1, 0));
					if (hasVisibleContentAfter) {
						this.contentContainer.addChild(new Spacer(1));
					}
				} else {
					this.contentContainer.addChild(
						new Markdown(content.thinking.trim(), 1, 0, this.markdownTheme, {
							color: (text: string) => theme.fg("thinkingText", text),
							italic: true,
						}),
					);
					if (hasVisibleContentAfter) {
						this.contentContainer.addChild(new Spacer(1));
					}
				}
			}
		}

		const hasToolCalls = msg.content.some((c) => c.type === "toolCall");
		if (!hasToolCalls) {
			if (msg.stopReason === "aborted") {
				const abortMessage =
					msg.errorMessage && msg.errorMessage !== "Request was aborted" ? msg.errorMessage : "Operation aborted";
				if (hasVisibleContent) {
					this.contentContainer.addChild(new Spacer(1));
				} else {
					this.contentContainer.addChild(new Spacer(1));
				}
				this.contentContainer.addChild(new Text(theme.fg("error", abortMessage), 1, 0));
			} else if (msg.stopReason === "error") {
				const errorMsg = msg.errorMessage || "Unknown error";
				this.contentContainer.addChild(new Spacer(1));
				this.contentContainer.addChild(new Text(theme.fg("error", `Error: ${errorMsg}`), 1, 0));
			}
		}
	}
}
