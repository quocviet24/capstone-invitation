"""Audit Canva SVG exports and produce isolated, clipped layer sources."""
import base64
import collections
import copy
import hashlib
import io
import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

from PIL import Image

SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG)
ET.register_namespace("xlink", XLINK)
ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / ".qa" / "canva"
OUT = ROOT / "public" / "assets"
URL = re.compile(r"url\(\s*#([^)]+)\s*\)")


def tag(node):
    return node.tag.rsplit("}", 1)[-1]


def read_pages():
    for file in sorted((ROOT / "canva-source").rglob("*.svg")):
        root = ET.parse(file).getroot()
        yield file, root, [node for node in root if tag(node) != "defs"]


def inspect():
    WORK.mkdir(parents=True, exist_ok=True)
    seen = {}
    report = {}
    for file, root, groups in read_pages():
        layers = []
        for index, group in enumerate(groups):
            nodes = list(group.iter())
            images = []
            for node in nodes:
                if tag(node) != "image":
                    continue
                href = node.get(f"{{{XLINK}}}href") or node.get("href", "")
                if not href.startswith("data:image/") or ";base64," not in href:
                    continue
                data = base64.b64decode(href.split(",", 1)[1])
                digest = hashlib.sha256(data).hexdigest()
                with Image.open(io.BytesIO(data)) as im:
                    suffix = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp"}.get(im.format)
                    if suffix is None:
                        continue
                    images.append(dict(
                        hash=digest, dimensions=im.size, mode=im.mode, size=len(data),
                        transform=node.get("transform"), mask=node.get("mask"),
                    ))
                    if digest not in seen:
                        asset = WORK / f"embedded-{digest[:12]}.{suffix}"
                        asset.write_bytes(data)
                        seen[digest] = asset.name
            layers.append(dict(
                index=index, tag=tag(group), attributes={
                    k: v for k, v in group.attrib.items() if k != "d"
                }, images=images, paths=sum(tag(n) == "path" for n in nodes),
                fills=dict(collections.Counter(n.get("fill") for n in nodes if n.get("fill"))),
                transforms=sorted({n.get("transform") for n in nodes if n.get("transform")}),
            ))
        report[file.name] = dict(attributes=root.attrib, layers=layers, nodes=dict(
            collections.Counter(tag(n) for n in root.iter())
        ))
        print(file.name, dict((x["index"], [(a["hash"][:12], a["dimensions"]) for a in x["images"]])
                              for x in layers if x["images"]))
    (WORK / "inspection.json").write_text(
        json.dumps(dict(pages=report, embedded=seen), indent=2), encoding="utf-8"
    )


def references(node):
    ref = set()
    for n in node.iter():
        for attribute, value in n.attrib.items():
            if attribute.endswith("href"):
                if value.startswith("#"):
                    ref.add(value[1:])
                elif not value.startswith("data:image/"):
                    raise ValueError("Unexpected external reference")
            ref.update(URL.findall(value))
            if "url(" in value and not URL.search(value):
                raise ValueError("Unexpected external URL")
    return ref


def isolate(root, groups, indexes, destination, crop=None):
    selected = [groups[i] for i in indexes]
    definitions = {n.get("id"): n for defs in root if tag(defs) == "defs"
                   for n in defs if n.get("id")}
    found = set()
    pending = set().union(*(references(n) for n in selected))
    while pending:
        key = pending.pop()
        if key in found or key not in definitions:
            continue
        found.add(key)
        pending.update(references(definitions[key]) - found)
    result = ET.Element(f"{{{SVG}}}svg", root.attrib)
    if crop:
        x, y, w, h = crop
        result.attrib.update(viewBox=f"{x} {y} {w} {h}", width=str(w), height=str(h))
    defs = ET.SubElement(result, f"{{{SVG}}}defs")
    defs.extend(copy.deepcopy(node) for key, node in definitions.items() if key in found)
    result.extend(copy.deepcopy(node) for node in selected)
    ET.ElementTree(result).write(destination, encoding="utf-8", xml_declaration=True)


if __name__ == "__main__":
    inspect()
    if len(sys.argv) > 1:
        plan = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
        pages = list(read_pages())
        OUT.mkdir(parents=True, exist_ok=True)
        for name, entry in plan.items():
            page = entry["page"]
            _, root, groups = pages[page - 1]
            destination = (OUT if entry.get("vector") else WORK) / f"{name}.svg"
            isolate(root, groups, entry["groups"], destination, entry.get("crop") if entry.get("vector") else None)
