"""Lee los .3mf sueltos de Descargas y deja sus datos y portadas para el catálogo.

Uso:  python catalogo/importar.py   y luego   python catalogo/generar.py
No entran: la subcarpeta de Telegram, las licencias no comerciales (NC) ni los
archivos sin imagen propia.
"""
import html
import io
import json
import re
import unicodedata
import zipfile
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
DESCARGAS = Path.home() / "Downloads"
IMG = AQUI / "img"

# Se evalúan en orden: la primera que coincide gana.
SECCIONES = [
    ("Fumadores (+18)", r"cigar|tobacco|rolling|grinder|smok|reefer|stash|herb|ganja|香烟|卷烟|火机|MED Vault|sparkcase|nike stash"),
    ("Joyeros y cajas", r"jewel|jewer|joyer|joias|schmuck|首饰|gothic baroque"),
    ("Navidad", r"christmas|navid|natal|santa|snowman|reindeer|grinch|gingerbread|claus|pres[eé]pio|nativity|angel|jesus|xmas"),
    ("Religiosos", r"virgen|rocio.*medalla|medalla"),
    ("Llaveros e imanes", r"keychain|llavero|chaveiro|magnet|imanes|冰箱贴|keyring"),
    ("Marcos, fotos y nombres", r"frame|photo|instax|polaroid|fuji|name sign|nome|letra|camila|相框|window"),
    ("Kit cards", r"kit card|kit\+card|tcg"),
    ("Dragon Ball", r"dragon ?ball|goku|buu|frieza|kame|sparking"),
    ("Pokémon y anime", r"pok[eé]mon|charizard|mewtwo|mew|umbreon|vaporeon|eevee|ponyta|snorlax|gengar|pikachu|皮卡丘|哆啦|doraemon|digimon|数码宝贝"),
    ("Personajes", r"snoopy|史努比|kitty|mickey|lia"),
    ("Cajas y contenedores", r"container|box|jar|vase|bottle|caja|容器|收纳|tray|palette|paleta"),
]
OTROS = "Hogar, gaming y más"
# Títulos que no se pueden escribir con la letra del PDF.
NOMBRES = {
    "FlowerContainerWithLid": "Envases flor con tapa",
    "ContainerWithLid": "Envases con tapa",
    "13cm优化过的鼻子": "Traje navideño de Pikachu",
    "15优化过的鼻子": "Traje navideño de Pikachu",
    "6MM卷烟器": "Armador de cigarrillos 6 mm",
    "ok加布兽小号": "Figura Gabumon 32 cm",
    "史努比房子": "Snoopy y su casa",
    "四色哆啦A梦": "Imán Doraemon 4 colores",
    "大牌K70": "Caja organizadora para regalo",
    "工程白色": "Marco para Polaroid Go",
    "眼睛一体打印": "Figura V-mon (Digimon)",
    "粗中支": "Cajetilla y funda de encendedor",
}


def nombre_de(titulo, archivo):
    for clave, nombre in NOMBRES.items():
        if archivo.startswith(clave):
            return nombre
    for texto in (titulo, archivo):
        t = unicodedata.normalize("NFC", html.unescape(texto or ""))
        t = t.encode("cp1252", "ignore").decode("cp1252")
        t = re.sub(r"\s+", " ", t.replace("+", " ").replace("_", " ")).strip(" -()")
        if len(t) >= 4:
            return t[0].upper() + t[1:]
    return None


def portada(z):
    nombres = z.namelist()
    for patron in (r"Auxiliaries/\.thumbnails/thumbnail_middle", r"Metadata/plate_1\.png", r"Metadata/thumbnail", r"Auxiliaries/Model Pictures/"):
        for n in nombres:
            if re.match(patron + r".*", n) and n.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                return Image.open(io.BytesIO(z.read(n))).convert("RGBA")
    return None


IMG.mkdir(exist_ok=True)
fichas, vistos, fuera = [], set(), {"licencia NC": [], "sin imagen o ilegible": []}
for ruta in sorted(DESCARGAS.glob("*.3mf")):
    try:
        with zipfile.ZipFile(ruta) as z:
            cabeza = z.open("3D/3dmodel.model").read(30000).decode("utf-8", "ignore")
            meta = dict(re.findall(r'<metadata name="([^"]+)">(.*?)</metadata>', cabeza, re.S))
            titulo = html.unescape(meta.get("Title", "")).strip()
            clave = (titulo or re.sub(r"\W|\d$", "", ruta.stem)).lower()
            if clave in vistos:
                continue
            if "NC" in meta.get("License", "").split("-"):
                fuera["licencia NC"].append(ruta.name)
                continue
            im = portada(z)
        if ruta.stem.startswith(("Meshy_AI_Low_Poly_Majin", "Part 1_B")):
            im = None  # piezas sueltas sin portada útil
    except (zipfile.BadZipFile, KeyError, OSError):
        im = None
    if im is None:
        fuera["sin imagen o ilegible"].append(ruta.name)
        continue
    vistos.add(clave)
    nombre = nombre_de(titulo, ruta.stem)
    busca = f"{ruta.stem} {titulo}"
    seccion = next((s for s, p in SECCIONES if re.search(p, busca, re.I)), OTROS)
    imagen = f"{len(fichas):03}.png"
    im.thumbnail((500, 500))
    im.save(IMG / imagen)
    fichas.append({"nombre": nombre or "Modelo 3D", "seccion": seccion, "imagen": imagen, "archivo": ruta.name})

orden = [s for s, _ in SECCIONES] + [OTROS]
fichas.sort(key=lambda f: (orden.index(f["seccion"]), f["nombre"].lower()))
(AQUI / "extra.json").write_text(json.dumps(fichas, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(fichas), "fichas nuevas")
for s in orden:
    print(f"  {s}: " + " | ".join(f["nombre"][:30] for f in fichas if f["seccion"] == s))
for motivo, lista in fuera.items():
    print(motivo, len(lista), lista)
