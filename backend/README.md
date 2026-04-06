# Backend (FastAPI)

## Implemented

- Queue + task status (`/api/queue`, `/ws/queue`, `/ws/queue/{task_id}`)
- Wan 2.2 Image-to-Video integration with ComfyUI workflow:
  - workflow file: `backend/workflows/image_to_video_wan22.json`
  - API: `POST /api/video/from-image` (multipart/form-data)
  - task result: `GET /api/video/result/{task_id}`
  - video download: `GET /api/video/download/{task_id}`

## Required env

Set in `backend/.env`:

- `COMFYUI_URL` (default `http://127.0.0.1:8188`)
- `COMFYUI_OUTPUT_DIR` (path to your ComfyUI `output` directory)

## Quick test

```powershell
curl -X POST http://127.0.0.1:8000/api/video/from-image `
  -F "image=@C:\path\to\test.jpg" `
  -F "prompt=camera slowly zooms in, cinematic" `
  -F "aspect_ratio=16:9" `
  -F "quality=standard" `
  -F "duration_seconds=3"
```

