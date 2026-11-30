"""Generate the official Numerical Solver icon assets."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(exist_ok=True)

SIZE = 1024
CANVAS = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
DRAW = ImageDraw.Draw(CANVAS)

# Rounded dark application tile.
MARGIN = 48
DRAW.rounded_rectangle(
    (MARGIN, MARGIN, SIZE - MARGIN, SIZE - MARGIN),
    radius=210,
    fill=(18, 20, 23, 255),
)

# Subtle technical grid.
for coordinate in range(220, 850, 105):
    DRAW.line((coordinate, 220, coordinate, 804), fill=(48, 54, 64, 110), width=5)
for coordinate in range(220, 805, 105):
    DRAW.line((220, coordinate, 804, coordinate), fill=(48, 54, 64, 110), width=5)

# Teal mathematical curve.
curve = []
for i in range(220):
    x = 210 + i * 3
    y = 700 - i * 0.95 - 115 * __import__("math").sin(i / 34)
    curve.append((x, y))
DRAW.line(curve, fill=(37, 99, 235, 255), width=28, joint="curve")

# Sigma / solution symbol.
font_paths = [
    r"C:\Windows\Fonts\segoeuisl.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\calibri.ttf",
]
font = None
for path in font_paths:
    if Path(path).exists():
        font = ImageFont.truetype(path, 430)
        break
if font is None:
    font = ImageFont.load_default()

text = "Σ"
box = DRAW.textbbox((0, 0), text, font=font)
text_width = box[2] - box[0]
text_height = box[3] - box[1]
DRAW.text(
    ((SIZE - text_width) / 2, 178 - text_height * 0.10),
    text,
    font=font,
    fill=(255, 255, 255, 255),
)

# Highlight solution point.
DRAW.ellipse((714, 385, 786, 457), fill=(52, 211, 153, 255), outline=(255, 255, 255, 255), width=18)

png_path = ASSETS / "numerical_solver_icon.png"
ico_path = ASSETS / "numerical_solver_icon.ico"
CANVAS.save(png_path)
CANVAS.resize((256, 256), Image.Resampling.LANCZOS).save(
    ico_path,
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

print(png_path)
print(ico_path)
