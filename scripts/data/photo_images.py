"""Pillow operations for local BirdNet photo derivatives."""
from hashlib import sha256
from io import BytesIO

import PIL
from PIL import Image, ImageOps, features

from validate_catalogue import require

DEFAULTS = {"thumbnail": [320, 80], "preview": [800, 85], "large": [1600, 92]}
FORMATS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}


def settings(config, base):
    require(features.check("webp"), "Pillow requires WebP support")
    overrides = config.get("variants", {})
    require(isinstance(overrides, dict) and overrides.keys() <= DEFAULTS.keys(), "Invalid variant")
    variants = DEFAULTS | overrides
    for name, pair in variants.items():
        require(isinstance(pair, list) and len(pair) == 2 and all(type(v) is int for v in pair)
                and 0 < pair[0] <= DEFAULTS[name][0] and 1 <= pair[1] <= 100, f"Invalid {name}")
    require(variants["thumbnail"][0] <= variants["preview"][0] <= variants["large"][0],
            "Variant sizes must increase")
    mark = config.get("watermark", {})
    require(isinstance(mark, dict) and mark.keys() <= {"mode", "png", "widthPercent", "opacity"},
            "Invalid watermark settings")
    mode = mark.get("mode", "PRESERVE")
    require(mode in ("PRESERVE", "NONE", "APPLY"), "Unknown watermark mode")
    recipe = {"revision": 1, "pillow": PIL.__version__, "webp": features.version("webp"),
              "variants": variants, "mode": mode}
    logo = None
    if mode == "APPLY":
        width, opacity = mark.get("widthPercent", 25), mark.get("opacity", 100)
        require(all(type(x) is int and 1 <= x <= 100 for x in (width, opacity)),
                "Watermark percentages must be integers from 1 to 100")
        require(isinstance(mark.get("png"), str) and mark["png"], "APPLY needs a transparent PNG")
        data = (base / mark["png"]).read_bytes()
        with Image.open(BytesIO(data), formats=["PNG"]) as image:
            require(not image.is_animated, "Animated watermark")
            logo = image.convert("RGBA")
        low, high = logo.getchannel("A").getextrema()
        require(low < 255 and high > 0, "Expected a visible PNG with transparency")
        recipe.update(widthPercent=width, opacity=opacity, pngSha256=sha256(data).hexdigest())
        logo.putalpha(logo.getchannel("A").point(lambda a: round(a * opacity / 100)))
    return recipe, logo


def decode(data, extension):
    with Image.open(BytesIO(data), formats=[FORMATS[extension]]) as image:
        require(not getattr(image, "is_animated", False), "Animated source")
        ImageOps.exif_transpose(image, in_place=True)
        pixels = image.convert("RGBA" if image.has_transparency_data else "RGB")
        pixels.info.clear()
        return pixels


def render(pixels, edge, quality, recipe, logo):
    # Each size comes from the oriented source, never a previous WebP.
    frame = pixels.copy()
    frame.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    if logo is not None:
        stamp = logo.copy()
        pad = min(frame.size) // 40
        width = min(frame.width - 2 * pad, max(1, frame.width * recipe["widthPercent"] // 100))
        stamp.thumbnail((width, frame.height - 2 * pad), Image.Resampling.LANCZOS)
        frame = frame.convert("RGBA")
        frame.alpha_composite(stamp, (frame.width - pad - stamp.width, frame.height - pad - stamp.height))
    buffer = BytesIO()
    frame.info.clear()
    frame.save(buffer, "WEBP", quality=quality)
    return buffer.getvalue(), frame.size


def verify_webp(data, variant):
    require(len(data) == variant["bytes"] and sha256(data).hexdigest() == variant["sha256"],
            "WebP checksum mismatch")
    with Image.open(BytesIO(data), formats=["WEBP"]) as image:
        image.load()
        require(image.size == (variant["width"], variant["height"]) and not image.is_animated,
                "Unexpected WebP dimensions or animation")
        require(not {"exif", "xmp", "icc_profile", "comment"} & image.info.keys(),
                "Unexpected WebP metadata")
