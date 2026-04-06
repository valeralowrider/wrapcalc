from __future__ import annotations

import io
import json
import random
import re
import shutil
import subprocess
import uuid
from pathlib import Path

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from ..config import settings

router = APIRouter(prefix="/api/stealth", tags=["stealth"])

ROOT_DIR = Path(__file__).resolve().parents[3]
OUTPUT_DIR = ROOT_DIR / "output" / "stealth"
UPLOAD_DIR = ROOT_DIR / "output" / "stealth_uploads"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _hive_secret() -> str:
    raw = settings.hive_api_key.strip()
    if not raw:
        return ""
    if ":" in raw:
        return raw.split(":", 1)[1].strip()
    return raw


def _extract_hive_output_classes(hive_result: dict[str, object]) -> list[dict[str, object]]:
    if "output" in hive_result:
        return list(hive_result["output"][0]["classes"])
    if "result" in hive_result:
        return list(hive_result["result"][0]["output"][0]["classes"])
    if "response" in hive_result and "output" in hive_result["response"]:
        return list(hive_result["response"]["output"][0]["classes"])
    raise HTTPException(
        status_code=500,
        detail=f"Неожиданный формат ответа Hive: {str(hive_result)[:300]}",
    )


def _build_detection_payload(
    classes: dict[str, float],
    *,
    source: str,
    metadata_found: list[str] | None = None,
    exif_keys: list[str] | None = None,
) -> dict[str, object]:
    ai_score = classes.get("ai_generated", 0.0) * 100
    deepfake_score = classes.get("deepfake", 0.0) * 100
    not_ai_score = classes.get("not_ai_generated", 0.0) * 100

    exclude = {
        "ai_generated",
        "not_ai_generated",
        "deepfake",
        "not_ai_generated_audio",
        "ai_generated_audio",
        "inconclusive",
        "inconclusive_video",
        "none",
    }
    generators = {k: v for k, v in classes.items() if k not in exclude and v > 0.0001}
    top_generator = max(generators, key=generators.get) if generators else ""
    top_generator_score = generators.get(top_generator, 0.0) * 100
    top5 = sorted(generators.items(), key=lambda x: x[1], reverse=True)[:5]
    top10_any = sorted(classes.items(), key=lambda x: x[1], reverse=True)[:10]

    return {
        "is_ai": ai_score >= 50,
        "confidence": round(ai_score, 1),
        "not_ai_confidence": round(not_ai_score, 1),
        "deepfake_score": round(deepfake_score, 1),
        "top_generator": top_generator,
        "top_generator_score": round(top_generator_score, 1),
        "top_generators": [
            {"name": name, "score": round(score * 100, 2)} for name, score in top5
        ],
        "top_classes": [
            {"name": name, "score": round(score * 100, 2)} for name, score in top10_any
        ],
        "metadata_found": metadata_found or [],
        "exif_keys": exif_keys or [],
        "source": source,
    }


def _collect_photo_metadata(data: bytes) -> tuple[list[str], list[str]]:
    metadata_markers = [
        "stable diffusion",
        "stablediffusion",
        "midjourney",
        "automatic1111",
        "invokeai",
        "comfyui",
        "dall-e",
        "firefly",
        "generator",
        "negative prompt",
        "steps",
        "sampler",
        "seed",
        "model hash",
    ]
    text = data.decode("latin-1", errors="ignore").lower()
    found = sorted({m for m in metadata_markers if m in text})

    exif_keys: list[str] = []
    try:
        from PIL import ExifTags, Image

        img = Image.open(io.BytesIO(data))
        exif = img.getexif()
        if exif:
            for tag_id, value in exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                if value not in (None, "", b""):
                    exif_keys.append(str(tag_name))
    except Exception:
        pass

    return found, sorted(set(exif_keys))


def _local_detect_photo(data: bytes) -> dict[str, object]:
    metadata_found, exif_keys = _collect_photo_metadata(data)
    score = 8.0

    if metadata_found:
        score += min(65.0, 24.0 + len(metadata_found) * 8.0)
    if not exif_keys:
        score += 7.0
    if re.search(rb"(sdxl|stablediffusion|midjourney|comfyui|automatic1111)", data, re.IGNORECASE):
        score += 15.0

    ai_score = max(0.0, min(99.0, score))
    classes = {
        "ai_generated": ai_score / 100.0,
        "not_ai_generated": 1.0 - (ai_score / 100.0),
        "deepfake": 0.05 if ai_score >= 50 else 0.01,
    }
    return _build_detection_payload(
        classes,
        source="local_heuristic",
        metadata_found=metadata_found,
        exif_keys=exif_keys,
    )


@router.post("/detect")
async def detect_ai(
    file: UploadFile = File(...),
    file_type: str = Form("photo"),
) -> dict[str, object]:
    """
    Анализирует файл через Hive API (модель ai-generated-and-deepfake-content-detection).
    """
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Пустой файл")

    hive_secret = _hive_secret()
    if not hive_secret:
        raise HTTPException(status_code=500, detail="HIVE_API_KEY не настроен в .env файле")

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                "https://api.thehive.ai/api/v3/hive/ai-generated-and-deepfake-content-detection",
                headers={
                    "Authorization": f"Bearer {hive_secret}",
                    "Accept": "application/json",
                },
                files={
                    "media": (
                        file.filename or "image.jpg",
                        data,
                        file.content_type
                        or ("video/mp4" if file_type == "video" else "image/jpeg"),
                    )
                },
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Hive API ошибка (v3): {response.text[:200]}",
                )
            hive_result = response.json()
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Hive API не ответил (timeout)")
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail=f"Ошибка соединения с Hive: {exc}")

    try:
        output = _extract_hive_output_classes(hive_result)
        classes = {
            str(item.get("class")): float(item.get("value", 0))
            for item in output
            if item.get("class") is not None
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Не удалось разобрать ответ Hive: {exc}")

    metadata_found, exif_keys = _collect_photo_metadata(data) if file_type == "photo" else ([], [])
    return _build_detection_payload(
        classes,
        source="hive_api",
        metadata_found=metadata_found,
        exif_keys=exif_keys,
    )


@router.post("/detect-local")
async def detect_ai_local(
    file: UploadFile = File(...),
    file_type: str = Form("photo"),
) -> dict[str, object]:
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Пустой файл")

    if file_type == "photo":
        return _local_detect_photo(data)

    # Видео: быстрая эвристика по метаданным контейнера/строкам.
    text = data[:200000].decode("latin-1", errors="ignore").lower()
    hits = [k for k in ["comfyui", "stable diffusion", "midjourney", "runway", "sora"] if k in text]
    score = 18.0 + min(50.0, len(hits) * 14.0)
    classes = {
        "ai_generated": score / 100.0,
        "not_ai_generated": 1.0 - (score / 100.0),
        "deepfake": 0.08 if hits else 0.02,
    }
    return _build_detection_payload(
        classes,
        source="local_heuristic",
        metadata_found=hits,
        exif_keys=[],
    )


@router.post("/clean")
async def clean_ai_marks(
    file: UploadFile = File(...),
    file_type: str = Form("photo"),
    options: str = Form("{}"),
) -> dict[str, object]:
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Пустой файл")

    try:
        opts_raw = json.loads(options) if options else {}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Некорректный JSON options: {exc}")

    remove_exif = bool(opts_raw.get("remove_exif", True))
    do_noise = bool(opts_raw.get("noise", True))
    do_resize = bool(opts_raw.get("resize_trick", True))
    do_sharpen = bool(opts_raw.get("sharpen", True))
    do_double_compress = bool(opts_raw.get("double_compress", False))
    do_aggressive_noise = bool(opts_raw.get("aggressive_noise", False))
    do_channel_shift = bool(opts_raw.get("channel_shift", False))
    do_color_jitter = bool(opts_raw.get("color_jitter", False))
    do_fft_attack = bool(opts_raw.get("fft_attack", False))
    do_super_resize = bool(opts_raw.get("super_resize_2x", False))
    do_median_filter = bool(opts_raw.get("median_filter", False))
    do_spectral_balance = bool(opts_raw.get("spectral_balance", False))
    do_gradient_smooth = bool(opts_raw.get("gradient_smooth", False))
    do_hot_pixels = bool(opts_raw.get("hot_pixels", False))
    do_banding = bool(opts_raw.get("banding_artifacts", False))
    do_palette_dither = bool(opts_raw.get("palette_dither", False))
    do_jpeg_cycles = bool(opts_raw.get("jpeg_cycles_x6", False))

    operations: list[str] = []
    base_name = f"stealth_{uuid.uuid4().hex[:8]}"

    if file_type == "video":
        out_path = OUTPUT_DIR / f"{base_name}.mp4"
        out_path.write_bytes(data)
        operations.append("Сохранён файл")
        operations.append("Удаление метаданных видео требует отдельной FFmpeg-обработки")
        return {"success": True, "operations": operations, "output_file": str(out_path)}

    try:
        from PIL import Image, ImageEnhance, ImageFilter
        import numpy as np
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Требуются зависимости Pillow/numpy: {exc}",
        )

    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Не удалось прочитать изображение: {exc}")

    w, h = img.size
    original_exif = img.info.get("exif")

    if do_resize:
        scale = 0.97 + random.uniform(0, 0.04)
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
        img = img.resize((w, h), Image.LANCZOS)
        operations.append("✓ Resize туда-обратно")

    if do_super_resize:
        img = img.resize((max(2, w * 2), max(2, h * 2)), Image.LANCZOS)
        img = img.resize((w, h), Image.LANCZOS)
        operations.append("⚡ Super resize 2x -> original")

    if do_sharpen:
        img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
        img = img.filter(ImageFilter.UnsharpMask(radius=1.5, percent=130, threshold=2))
        operations.append("✓ Blur + Sharpen")

    if do_median_filter:
        img = img.filter(ImageFilter.MedianFilter(size=3))
        operations.append("⚡ Median filter")

    if do_noise:
        arr = np.asarray(img).astype("int16")
        noise = np.random.normal(0, 2.5, arr.shape).astype("int16")
        arr = np.clip(arr + noise, 0, 255).astype("uint8")
        img = Image.fromarray(arr)
        operations.append("✓ Маскирующий шум (σ=2.5)")

    if do_aggressive_noise:
        arr = np.asarray(img).astype("int16")
        noise = np.random.normal(0, 7, arr.shape).astype("int16")
        arr = np.clip(arr + noise, 0, 255).astype("uint8")
        img = Image.fromarray(arr)
        operations.append("⚡ Сильный шум (σ=7)")

    if do_channel_shift:
        arr = np.asarray(img).copy()
        r_ch, g_ch, b_ch = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        shift = random.randint(1, 3)
        r_ch = np.roll(r_ch, shift, axis=1)
        b_ch = np.roll(b_ch, -shift, axis=0)
        arr = np.stack([r_ch, g_ch, b_ch], axis=2).astype("uint8")
        img = Image.fromarray(arr)
        operations.append("⚡ Сдвиг RGB каналов")

    if do_color_jitter:
        img = ImageEnhance.Color(img).enhance(1.0 + random.uniform(-0.08, 0.08))
        img = ImageEnhance.Brightness(img).enhance(1.0 + random.uniform(-0.05, 0.05))
        img = ImageEnhance.Contrast(img).enhance(1.0 + random.uniform(-0.06, 0.06))
        img = ImageEnhance.Sharpness(img).enhance(1.0 + random.uniform(-0.05, 0.05))
        operations.append("⚡ Агрессивная цветокоррекция")

    if do_spectral_balance:
        arr = np.asarray(img).astype(np.float32)
        low = np.zeros_like(arr)
        for c in range(3):
            ch = arr[:, :, c]
            fft = np.fft.fft2(ch)
            fft_shift = np.fft.fftshift(fft)
            rows, cols = ch.shape
            crow, ccol = rows // 2, cols // 2
            r = min(rows, cols) // 10
            mask = np.zeros((rows, cols), dtype=np.float32)
            mask[crow - r : crow + r, ccol - r : ccol + r] = 1.0
            low_freq = fft_shift * mask
            low_back = np.abs(np.fft.ifft2(np.fft.ifftshift(low_freq)))
            low[:, :, c] = low_back
        high = arr - low
        arr = np.clip((low * 0.96) + (high * 1.06), 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        operations.append("⚡ Спектральная коррекция")

    if do_gradient_smooth:
        sm = img.filter(ImageFilter.SMOOTH_MORE)
        arr = np.asarray(img).astype(np.float32)
        arr_sm = np.asarray(sm).astype(np.float32)
        arr_mix = np.clip(arr * 0.72 + arr_sm * 0.28, 0, 255).astype(np.uint8)
        img = Image.fromarray(arr_mix)
        operations.append("⚡ Градиентная оптимизация")

    if do_fft_attack:
        arr = np.array(img).astype(np.float32)
        result_channels: list[np.ndarray] = []
        for c in range(3):
            channel = arr[:, :, c]
            fft = np.fft.fft2(channel)
            fft_shift = np.fft.fftshift(fft)

            rows, cols = channel.shape
            crow, ccol = rows // 2, cols // 2
            mask = np.ones((rows, cols), dtype=np.float32)
            r = min(rows, cols) // 6
            mask[crow - r : crow + r, ccol - r : ccol + r] = 0

            noise_real = np.random.normal(0, 3.0, (rows, cols)) * mask
            noise_imag = np.random.normal(0, 3.0, (rows, cols)) * mask
            fft_shift_noisy = fft_shift + (noise_real + 1j * noise_imag)

            fft_back = np.fft.ifftshift(fft_shift_noisy)
            channel_back = np.abs(np.fft.ifft2(fft_back))
            result_channels.append(np.clip(channel_back, 0, 255))

        arr_result = np.stack(result_channels, axis=2).astype(np.uint8)
        img = Image.fromarray(arr_result)
        operations.append("⚡ FFT-атака на частотные паттерны")

    if do_hot_pixels:
        arr = np.asarray(img).copy()
        h2, w2, _ = arr.shape
        count = max(1, int((h2 * w2) * 0.0008))
        ys = np.random.randint(0, h2, count)
        xs = np.random.randint(0, w2, count)
        vals = np.random.choice([0, 255], size=(count, 3)).astype(np.uint8)
        arr[ys, xs] = vals
        img = Image.fromarray(arr)
        operations.append("⚡ Hot pixels")

    if do_banding:
        arr = np.asarray(img).astype(np.int16)
        luma = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]).astype(np.int16)
        q = ((luma // 8) * 8).astype(np.int16)
        dither = np.random.randint(-2, 3, size=q.shape).astype(np.int16)
        q = np.clip(q + dither, 0, 255)
        ratio = (q + 1) / (luma + 1)
        arr2 = arr.astype(np.float32)
        arr2[:, :, 0] *= ratio
        arr2[:, :, 1] *= ratio
        arr2[:, :, 2] *= ratio
        arr = np.clip(arr2, 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        operations.append("⚡ Banding артефакты")

    if do_palette_dither:
        img = img.convert("P", palette=Image.ADAPTIVE, colors=192, dither=Image.FLOYDSTEINBERG).convert("RGB")
        operations.append("⚡ Квантизация палитры + dithering")

    if do_double_compress:
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=75, optimize=True)
        buf.seek(0)
        img = Image.open(buf).convert("RGB")
        operations.append("⚡ Двойное пересжатие (75%→88%)")

    if do_jpeg_cycles:
        qualities = [92, 88, 85, 82, 80, 78]
        for q in qualities:
            buf = io.BytesIO()
            img.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
            buf.seek(0)
            img = Image.open(buf).convert("RGB")
        operations.append("⚡ JPEG cycles x6")

    quality = 82 if do_double_compress else 88
    out_path = OUTPUT_DIR / f"{base_name}.jpg"
    save_kwargs = {"quality": quality, "optimize": True, "progressive": True}
    if not remove_exif and original_exif:
        save_kwargs["exif"] = original_exif
    img.save(out_path, "JPEG", **save_kwargs)
    if remove_exif:
        operations.append("✓ Удалены EXIF и метаданные")
    else:
        operations.append("✓ EXIF сохранён")
    operations.append(f"✓ Сохранено (JPEG {quality}%)")
    return {"success": True, "operations": operations, "output_file": str(out_path)}


@router.post("/clean-video")
async def clean_video_ffmpeg(
    file: UploadFile = File(...),
):
    """
    Очистка AI-меток с видео через FFmpeg.
    Разрушает темпоральные паттерны и удаляет метаданные.
    """
    ffmpeg_path = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg" or "/usr/local/bin/ffmpeg"
    if not ffmpeg_path or not Path(ffmpeg_path).exists():
        raise HTTPException(
            status_code=500,
            detail="FFmpeg не найден. Установи: brew install ffmpeg",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Пустой файл")

    in_suffix = Path(file.filename or "video.mp4").suffix or ".mp4"
    in_filename = f"stealth_in_{uuid.uuid4().hex[:8]}{in_suffix}"
    out_filename = f"stealth_{uuid.uuid4().hex[:8]}.mp4"

    in_path = UPLOAD_DIR / in_filename
    out_path = OUTPUT_DIR / out_filename

    in_path.write_bytes(data)

    try:
        cmd = [
            ffmpeg_path,
            "-i",
            str(in_path),
            "-vf",
            (
                "crop=iw-4:ih-4:2:2,"
                "scale=iw+4:ih+4,"
                "noise=alls=3:allf=t+u,"
                "unsharp=3:3:0.5:3:3:0.0,"
                "eq=brightness=0.01:saturation=1.02:contrast=1.01"
            ),
            "-r",
            "25",
            "-c:v",
            "libx264",
            "-crf",
            "23",
            "-preset",
            "medium",
            "-map_metadata",
            "-1",
            "-c:a",
            "copy",
            "-y",
            str(out_path),
        ]

        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=300,
            check=False,
        )
        if result.returncode != 0:
            raise HTTPException(
                status_code=500,
                detail=f"FFmpeg ошибка: {result.stderr[-500:]}",
            )
    finally:
        if in_path.exists():
            in_path.unlink()

    operations = [
        "✓ Удалены все метаданные видео",
        "✓ Обрезка краёв (4px) + масштаб обратно",
        "✓ Добавлен маскирующий видео-шум",
        "✓ Применён Unsharp mask",
        "✓ Лёгкая цветокоррекция",
        "✓ Изменён FPS (разрушает темпоральные паттерны)",
        "✓ Перекодировано H.264 с новыми параметрами",
    ]

    return {
        "success": True,
        "operations": operations,
        "output_file": str(out_path),
    }


@router.get("/download")
async def download_clean_file(file: str):
    target = Path(file).resolve()
    allowed_root = OUTPUT_DIR.resolve()
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Файл не найден")
    if target != allowed_root and allowed_root not in target.parents:
        raise HTTPException(status_code=403, detail="Доступ запрещён")
    return FileResponse(path=str(target), filename=target.name)
