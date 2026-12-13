"""Generate metadata for the development preview from processed files."""
import json
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
layers = json.loads((root / "scripts/layers.json").read_text(encoding="utf-8"))
purposes = {
    "sky": "Nền trời và mây", "hero-type": "Chữ nền lặp", "hero-flower-right": "Hoa lớn bên khung",
    "hero-flower-left": "Hoa nhỏ quanh chân dung", "polaroid": "Khung Polaroid và nền hoa lá",
    "portrait": "Chân dung Phương Thảo", "nameplate": "Nền thanh tên nghiêng",
    "ticket-flowers": "Họa tiết quanh vé khách", "ticket": "Viền vé co giãn",
    "avatar": "Ảnh mặc định khi thiếu avatar", "countdown-shape": "Vé từng đơn vị thời gian",
    "wish-paper": "Giấy viết lời chúc", "cat": "Ảnh mèo và cỏ", "send-shape": "Nút gửi",
    "date-ornament": "Hoa và đường kẻ trong phần ngày", "hero-title": "Tiêu đề gốc",
    "hero-subtitle": "Dòng thư mời", "host-title": "Tên chủ nhân gốc",
    "countdown-title": "Tiêu đề đếm ngược", "contact-flowers": "Hoa trang trí trang cuối",
}
inventory = []
for name, layer in layers.items():
    vector = layer.get("vector")
    filename = f"{name}.{'svg' if vector else 'webp'}"
    asset = root / "public/assets" / filename
    if vector:
        _, _, width, height = layer["crop"]
        transparent = True
    else:
        with Image.open(asset) as im:
            width, height = im.size
            alpha = im.convert("RGBA").getchannel("A")
            transparent = alpha.getextrema()[0] < 255
            if alpha.getbbox() is None:
                raise ValueError(f"Asset rỗng: {filename}")
    inventory.append(dict(file=filename, width=width, height=height, bytes=asset.stat().st_size,
                          transparent=transparent, page=layer["page"], purpose=purposes[name]))
(root / "scripts/assets.generated.json").write_text(json.dumps(inventory, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
lines = ["# Tài nguyên Canva", "",
         "Mở `/#/assets` khi chạy Vite để xem từng lớp trên nền caro.", "",
         "| Tệp | Trang | Kích thước | Byte | Alpha | Vị trí |",
         "| --- | --- | --- | ---: | --- | --- |"]
for item in inventory:
    lines.append("| {file} | {page} | {width} × {height} | {bytes} | {alpha} | {purpose} |".format(
        **item, alpha="Có" if item["transparent"] else "Không"))
lines += ["", "Ảnh nhúng trung gian được giữ cục bộ trong `.qa/canva/`. Các lớp trùng được nhận diện bằng SHA-256. Kích thước tài nguyên triển khai: "
          + f"{sum(item['bytes'] for item in inventory):,}" + " byte.", ""]
(root / "ASSET_INVENTORY.md").write_text("\n".join(lines), encoding="utf-8")
