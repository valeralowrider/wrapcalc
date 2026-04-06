import os
import sys

path = os.path.join(os.path.dirname(__file__), "app", "services", "workflow_loader.py")

content = '''from __future__ import annotations

import json
from pathlib import Path

WORKFLOWS_DIR = Path(__file__).parent.parent.parent / "workflows"


def load_workflow(name: str) -> dict:
    path = WORKFLOWS_DIR / name
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def ui_to_api_format(workflow_ui: dict) -> dict:
    # Строим карту связей: link_id -> (source_node_id, output_slot)
    links_map = {}
    for link in workflow_ui.get("links", []):
        link_id, src_node, src_slot, dst_node, dst_slot, link_type = link
        links_map[link_id] = (str(src_node), src_slot)

    api = {}

    for node in workflow_ui.get("nodes", []):
        node_type = node.get("type", "")

        # Пропускаем визуальные ноды
        if node_type in ("MarkdownNote", "Note", "NoteNode"):
            continue

        node_id = str(node["id"])
        inputs = {}

        # 1. Входящие связи от других нод
        linked_input_names = set()
        for inp in node.get("inputs", []):
            link_id = inp.get("link")
            if link_id is not None and link_id in links_map:
                src_node_id, src_slot = links_map[link_id]
                inputs[inp["name"]] = [src_node_id, src_slot]
                linked_input_names.add(inp["name"])

        # 2. Значения виджетов
        widgets = node.get("widgets_values", [])
        widget_names = _get_widget_names(node_type)

        if isinstance(widgets, dict):
            for k, v in widgets.items():
                if k != "videopreview":
                    inputs[k] = v

        elif isinstance(widgets, list) and widgets:
            if widget_names:
                for i, val in enumerate(widgets):
                    if i < len(widget_names):
                        name = widget_names[i]
                        # Не перезаписываем если уже пришло через link
                        if name not in linked_input_names:
                            inputs[name] = val
            else:
                # Неизвестная нода - пишем все виджеты с числовыми ключами
                for i, val in enumerate(widgets):
                    inputs[str(i)] = val

        api[node_id] = {
            "class_type": node_type,
            "inputs": inputs,
        }

    return api


def _get_widget_names(class_type: str) -> list:
    table = {
        "VAELoader": ["vae_name"],
        "UNETLoader": ["unet_name", "weight_dtype"],
        "CLIPLoader": ["clip_name", "type", "device"],
        "LoadImage": ["image", "upload"],
        "CLIPTextEncode": ["text"],
        "ModelSamplingSD3": ["shift"],
        "ConditioningZeroOut": [],
        "VAEDecode": [],
        "easy int": ["value"],
        "easy simpleMath": ["formula"],
        "KSamplerAdvanced": [
            "add_noise", "noise_seed", "control_after_generate",
            "steps", "cfg", "sampler_name", "scheduler",
            "start_at_step", "end_at_step", "return_with_leftover_noise",
        ],
        "WanImageToVideo": ["width", "height", "length", "batch_size"],
    }
    return table.get(class_type, [])
'''

with open(path, "w", encoding="utf-8") as f:
    f.write(content)

print("OK: workflow_loader.py updated")

sys.path.insert(0, os.path.dirname(__file__))
from app.services.workflow_loader import load_workflow, ui_to_api_format

wf = load_workflow("image_to_video_wan22.json")
api = ui_to_api_format(wf)

for node_id, label in [
    ("207", "easy simpleMath"),
    ("120", "ModelSamplingSD3 high"),
    ("109", "ModelSamplingSD3 low"),
]:
    node = api.get(node_id, {})
    inputs = node.get("inputs", {})
    print(f"Node {node_id} ({label}): {inputs}")

print("Done. Restart uvicorn and try again.")
