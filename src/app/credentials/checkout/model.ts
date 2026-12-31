import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import { integrationRequest } from "../model";
type Endpoint = paths["/v1/live/checkout"];
export type Settings =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
export type Profile = Settings["profile"];
export type Method = Profile["methods"][number];
export type Command =
  Endpoint["post"]["requestBody"]["content"]["application/json"];
export type Action =
  | Pick<
      Extract<Command, { action: "publish" }>,
      "action" | "profile" | "version"
    >
  | { action: "cancel"; id: string };
export async function readSettings(scope: Scope): Promise<Settings> {
  return integrationRequest(scope, undefined, "checkout");
}
export async function pixels(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 2 * 1024 * 1024
  )
    throw Error("invalid_image");
  const image = await createImageBitmap(file, {
    resizeWidth: 384,
    resizeQuality: "high",
  });
  try {
    if (!image.height || image.height > 1536 || image.height < 96)
      throw Error("invalid_image");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("invalid_image");
    const side = Math.min(image.width, image.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      96,
      96,
    );
    const rgba = ctx.getImageData(0, 0, 96, 96).data;
    return btoa(String.fromCharCode(...rgba));
  } finally {
    image.close();
  }
}
