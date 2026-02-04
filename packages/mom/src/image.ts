import sharp from "sharp";
import { readFileSync } from "fs";

const MAX_DIMENSION = 7680; // Stay under Anthropic's 8000px limit with margin

/**
 * Read an image file, resize if any dimension exceeds MAX_DIMENSION,
 * and return base64-encoded data.
 */
export async function readImageAsBase64(filePath: string): Promise<string> {
	const buffer = readFileSync(filePath);
	const metadata = await sharp(buffer).metadata();

	if (metadata.width && metadata.height && (metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION)) {
		const resized = await sharp(buffer)
			.resize({
				width: MAX_DIMENSION,
				height: MAX_DIMENSION,
				fit: "inside",
				withoutEnlargement: true,
			})
			.toBuffer();
		return resized.toString("base64");
	}

	return buffer.toString("base64");
}

/**
 * Resize a base64-encoded image if any dimension exceeds MAX_DIMENSION.
 * Returns the (possibly resized) base64 string.
 */
export async function resizeBase64Image(base64: string): Promise<string> {
	const buffer = Buffer.from(base64, "base64");
	const metadata = await sharp(buffer).metadata();

	if (metadata.width && metadata.height && (metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION)) {
		const resized = await sharp(buffer)
			.resize({
				width: MAX_DIMENSION,
				height: MAX_DIMENSION,
				fit: "inside",
				withoutEnlargement: true,
			})
			.toBuffer();
		return resized.toString("base64");
	}

	return base64;
}
