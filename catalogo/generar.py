"""Genera el catálogo en PDF (para WhatsApp) desde los datos de la Biblioteca 3D.

Uso, desde la carpeta del proyecto:  python catalogo/generar.py
Entran todas las fichas visibles; cada una indica sus formatos. Al agregar modelos al catálogo de la
web, se vuelve a correr y aparecen solos.
"""
import io
import json
import re
from pathlib import Path
from urllib.parse import quote

from PIL import Image
from reportlab.lib.colors import HexColor, white
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfgen import canvas

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "catalogo" / "Catalogo-3D.pdf"
PUBLIC = RAIZ / "public"

ts = (RAIZ / "src/lib/catalogo.ts").read_text(encoding="utf-8")
WHATSAPP = re.search(r"WHATSAPP = '(\d+)'", ts).group(1)
CATEGORIAS = dict(re.findall(r"\{ id: '([^']+)', nombre: '([^']+)'", ts))
# Primero lo que más interesa al público del catálogo.
ORDEN = ["accesorios", "munecos", "cuadros-3d", "rompecabezas-3d", "your-name", "anime"]
ORDEN += [c for c in CATEGORIAS if c not in ORDEN and c != "todo"]

fichas = json.loads((RAIZ / "src/data/catalogo.json").read_text(encoding="utf-8"))
fichas = list(fichas.values()) if isinstance(fichas, dict) else fichas
fichas = [m for m in fichas if not m.get("oculto")]
paquetes = json.loads((RAIZ / "src/data/paquetes.json").read_text(encoding="utf-8"))

WEB = "https://fleremiasflemin20-maker.github.io/catalogo-3d/"
PEDIR = WEB + "pedir.html"

# Página vertical con proporción de celular.
W, H = 360, 640
FONDO, TARJETA, TEXTO, GRIS, VERDE, ROSA = map(
    HexColor, ["#0D1117", "#161B23", "#F5F3EA", "#8B93A1", "#1FAF55", "#FFD45A"]
)


def foto(ruta, ancho, alto):
    """Recorta al centro y comprime para que el PDF pese poco."""
    im = Image.open(ruta).convert("RGBA")
    base = Image.new("RGBA", im.size, "#161B23")
    im = Image.alpha_composite(base, im).convert("RGB")
    r = ancho / alto
    w, h = im.size
    if w / h > r:
        x = int((w - h * r) / 2)
        im = im.crop((x, 0, w - x, h))
    else:
        y = int((h - w / r) / 2)
        im = im.crop((0, y, w, h - y))
    if im.width > ancho * 2.6:
        im = im.resize((int(ancho * 2.6), int(alto * 2.6)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=80)
    buf.seek(0)
    return ImageReader(buf)


LOGO = ImageReader(str(RAIZ / "catalogo" / "logo.png"))
AZUL = HexColor("#7FB2FF")


def logo(x, y, lado, alfa=1):
    c.saveState()
    c.setFillAlpha(alfa)
    c.drawImage(LOGO, x, y, lado, lado, mask="auto")
    c.restoreState()


def pagina(marca=True):
    """Marca de agua suave al centro y logo pequeño arriba; luego cierra la página."""
    if marca:
        logo(W / 2 - 130, H / 2 - 130, 260, 0.07)
        logo(W - 40, H - 40, 28)
    c.showPage()


def redonda(imagen, x, y, lado, radio=14):
    c.saveState()
    p = c.beginPath()
    p.roundRect(x, y, lado, lado, radio)
    c.clipPath(p, stroke=0, fill=0)
    c.drawImage(imagen, x, y, lado, lado)
    c.restoreState()


def pedir(nombre):
    return f"https://wa.me/{WHATSAPP}?text=" + quote(f'Hola, quiero pedir "{nombre}" del catálogo.')


def fondo():
    c.setFillColor(FONDO)
    c.rect(0, 0, W, H, stroke=0, fill=1)


def boton(x, y, w, h, texto, url, letra=9, suave=False):
    if suave:
        c.setStrokeColor(HexColor("#2F3845"))
        c.setFillColor(TARJETA)
        c.roundRect(x, y, w, h, h / 2, stroke=1, fill=1)
        c.setFillColor(TEXTO)
    else:
        c.setFillColor(VERDE)
        c.roundRect(x, y, w, h, h / 2, stroke=0, fill=1)
        c.setFillColor(white)
    c.setFont("Helvetica-Bold", letra)
    c.drawCentredString(x + w / 2, y + h / 2 - letra * 0.35, texto)
    c.linkURL(url, (x, y, x + w, y + h))


def lineas(texto, x, y, w, fuente, tam, color, maximo):
    c.setFillColor(color)
    c.setFont(fuente, tam)
    partes = simpleSplit(texto, fuente, tam, w)
    if len(partes) > maximo:
        partes = partes[:maximo]
        partes[-1] = partes[-1].rstrip(" .,") + "…"
    for p in partes:
        c.drawString(x, y, p)
        y -= tam * 1.2
    return y


secciones = [(k, [m for m in fichas if m["categoria"] == k]) for k in ORDEN]
secciones = [(k, v) for k, v in secciones if v]
sin_categoria = len(fichas) - sum(len(v) for _, v in secciones)
assert sin_categoria == 0, f"{sin_categoria} fichas con categoría desconocida"
# Lo importado de Descargas (catalogo/importar.py): secciones propias, sin precio.
EXTRA = RAIZ / "catalogo" / "extra.json"
for e in json.loads(EXTRA.read_text(encoding="utf-8")) if EXTRA.exists() else []:
    clave = "x-" + e["seccion"]
    if clave not in CATEGORIAS:
        CATEGORIAS[clave] = e["seccion"]
        secciones.append((clave, []))
    ficha = {"nombre": e["nombre"], "formatos": ["3MF"], "precio": 0, "consultar": True,
             "foto": RAIZ / "catalogo" / "img" / e["imagen"]}
    dict(secciones)[clave].append(ficha)
    fichas.append(ficha)

c = canvas.Canvas(str(SALIDA), pagesize=(W, H))
c.setTitle("Catálogo 3D · Fleremiasflemin")

# Portada: botón gigante, logo y poco más.
fondo()
c.setFillColor(ROSA)
c.roundRect(16, 530, W - 32, 96, 28, stroke=0, fill=1)
c.setFillColor(FONDO)
c.setFont("Helvetica-Bold", 14)
c.drawCentredString(W / 2, 594, "BUSCAR EN")
c.setFont("Helvetica-Bold", 30)
c.drawCentredString(W / 2, 556, "MAKERWORLD")
c.linkRect("", "guia", (16, 530, W - 16, 626))
c.setFillColor(TEXTO)
c.setFont("Helvetica-Bold", 11)
c.drawCentredString(W / 2, 516, "Busca lo que quieras: nosotros lo imprimimos")
# Burbujas de color alrededor del logo para darle movimiento.
for bx, by, br, color in [(62, 448, 14, AZUL), (306, 470, 8, ROSA), (52, 300, 6, ROSA),
                          (312, 296, 18, AZUL), (90, 498, 4, TEXTO), (286, 506, 5, AZUL)]:
    c.setFillColor(color)
    c.circle(bx, by, br, stroke=0, fill=1)
c.setStrokeColor(AZUL)
c.setLineWidth(1.5)
c.circle(W / 2, 380, 124, stroke=1, fill=0)
c.setStrokeColor(ROSA)
c.arc(W / 2 - 134, 246, W / 2 + 134, 514, 20, 110)
c.arc(W / 2 - 134, 246, W / 2 + 134, 514, 200, 110)
c.setLineWidth(1)
logo(W / 2 - 112, 268, 224)
c.setFillColor(TEXTO)
c.setFont("Helvetica-Bold", 36)
c.drawCentredString(W / 2, 184, "Catálogo 3D")
c.setFillColor(GRIS)
c.setFont("Helvetica", 12)
c.setFillColor(TEXTO)
c.setFont("Helvetica-Bold", 13)
c.drawCentredString(W / 2, 156, "Ing. Lenin Ricardo Bonilla Alvarez")
c.setFillColor(ROSA)
c.setFont("Helvetica-Oblique", 12)
c.drawCentredString(W / 2, 136, "o solo dime Flemin")
boton(70, 60, W - 140, 40, "Pedir por WhatsApp", f"https://wa.me/{WHATSAPP}", 13)
boton(70, 14, W - 140, 34, "Pide tu modelo (pega el enlace)", PEDIR, 11, suave=True)
pagina(marca=False)

# Índice
filas = [(k, CATEGORIAS[k], len(v)) for k, v in secciones] + [("paquetes", "Paquetes", len(paquetes)), ("guia", "Buscar en MakerWorld", "ver")]
for inicio in range(0, len(filas), 18):
    fondo()
    c.setFillColor(TEXTO)
    c.setFont("Helvetica-Bold", 22)
    c.drawString(28, 590, "Categorías")
    y = 550
    for clave, nombre, total in filas[inicio:inicio + 18]:
        c.setFillColor(TEXTO)
        c.setFont("Helvetica", 13)
        c.drawString(28, y, nombre)
        c.setFillColor(GRIS)
        c.drawRightString(W - 28, y, str(total))
        c.linkRect("", clave, (24, y - 7, W - 24, y + 15))
        y -= 28
    pagina()

# Productos: 4 por página
for clave, lista in secciones:
    for i in range(0, len(lista), 4):
        fondo()
        if i == 0:
            c.bookmarkPage(clave)
            c.addOutlineEntry(CATEGORIAS[clave], clave)
        c.setFillColor(ROSA)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(12, 615, CATEGORIAS[clave])
        for j, m in enumerate(lista[i:i + 4]):
            x, y = 12 + (j % 2) * 172, 308 - (j // 2) * 298
            redonda(foto(m.get("foto") or PUBLIC / "portadas" / m["portada"], 164, 164), x, y + 124, 164)
            yy = lineas(m["nombre"], x + 4, y + 108, 156, "Helvetica-Bold", 10, TEXTO, 3)
            yy = lineas(" · ".join(f for f in m["formatos"]),
                        x + 4, yy - 1, 156, "Helvetica", 8, GRIS, 1)
            if m.get("licencia"):
                autor = f"{m['autor']} · " if m.get("autor") else ""
                lineas(autor + m["licencia"], x + 4, yy - 1, 156, "Helvetica", 7, GRIS, 2)
            boton(x + 8, y + 8, 148, 22, "Pedir", pedir(m["nombre"]))
        pagina()

# Paquetes: uno por página
for i, p in enumerate(paquetes):
    fondo()
    if i == 0:
        c.bookmarkPage("paquetes")
        c.addOutlineEntry("Paquetes", "paquetes")
    y = lineas(p["nombre"], 20, 610, W - 40, "Helvetica-Bold", 17, ROSA, 2)
    for j, f in enumerate(p["fotos"][:4]):
        redonda(foto(PUBLIC / f, 156, 156), 20 + (j % 2) * 164, y - 156 - (j // 2) * 164, 156)
    y -= 344
    y = lineas(p["descripcion"], 20, y, W - 40, "Helvetica", 9, TEXTO, 12)
    boton(20, 22, W - 40, 32, "Pedir paquete", pedir(p["nombre"]), 12)
    pagina()

# Guía: búsquedas públicas de MakerWorld (no son productos propios).
# busquedas.txt: "# Tema" y debajo «texto=palabra» separados por ";" (en inglés salen más).
temas = []
for linea in (RAIZ / "catalogo/busquedas.txt").read_text(encoding="utf-8").splitlines():
    if linea.startswith("#"):
        temas.append((linea[1:].strip(), []))
    elif linea.strip():
        temas[-1][1].extend(p.strip().split("=") for p in linea.split(";"))
for i in range(0, len(temas), 3):
    fondo()
    if i == 0:
        c.bookmarkPage("guia")
        c.addOutlineEntry("Buscar en MakerWorld", "guia")
    c.setFillColor(ROSA)
    c.setFont("Helvetica-Bold", 18)
    c.drawString(20, 612, "Buscar en MakerWorld")
    lineas("¿Lo encontraste? Mándanos el enlace y lo imprimimos.", 20, 596, W - 40, "Helvetica-Bold", 10, TEXTO, 1)
    lineas("Son diseños de sus autores; la impresión depende de su licencia.", 20, 584, W - 40, "Helvetica", 8, GRIS, 1)
    y = 566
    for tema, lista in temas[i:i + 3]:
        c.setFillColor(TEXTO)
        c.setFont("Helvetica-Bold", 12)
        c.drawString(20, y, tema)
        for j, (texto, palabra) in enumerate(lista):
            boton(20 + (j % 2) * 164, y - 32 - (j // 2) * 31, 156, 25, texto,
                  "https://makerworld.com/es/search?keyword=" + quote(palabra), 9, suave=True)
        y -= 184
    pagina()

c.save()
print(f"{len(fichas)} fichas, {len(paquetes)} paquetes, {SALIDA.stat().st_size / 1e6:.1f} MB")
for k, v in secciones:
    print(f"  {CATEGORIAS[k]}: {len(v)}")
