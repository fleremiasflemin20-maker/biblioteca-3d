"""Video corto (vertical, con voz de Windows y música propia) que enseña a usar el catálogo.

Uso, después de generar el PDF:  python catalogo/video_guia.py
"""
import json
import math
import subprocess
import tempfile
import wave
from pathlib import Path

import fitz
import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
SALIDA = AQUI / "Guia-catalogo.mp4"
W, H, FPS = 720, 1280, 30
FONDO, TARJETA, TEXTO, GRIS, AMARILLO, AZUL, VERDE = (
    "#0D1117", "#1B212B", "#F5F3EA", "#8B93A1", "#FFD45A", "#7FB2FF", "#1FAF55")


def letra(tam, negrita=True):
    return ImageFont.truetype("C:/Windows/Fonts/" + ("arialbd.ttf" if negrita else "arial.ttf"), tam)


doc = fitz.open(AQUI / "Catalogo-3D.pdf")
ESCALA = 1.5  # página de 360x640 puntos a 540x960


def pagina(i):
    p = doc[i].get_pixmap(matrix=fitz.Matrix(ESCALA, ESCALA))
    return Image.frombytes("RGB", (p.width, p.height), p.samples)


def buscar(texto, desde=0):
    for i in range(desde, doc.page_count):
        hallado = doc[i].search_for(texto)
        if hallado:
            r = hallado[0]
            return i, ((r.x0 + r.x1) / 2 * ESCALA, (r.y0 + r.y1) / 2 * ESCALA)
    raise SystemExit(f"No encontré «{texto}» en el PDF")


def centrado(d, y, texto, fuente, color):
    d.text((W / 2, y), texto, font=fuente, fill=color, anchor="mm")


def base(paso, titulo, detalle):
    im = Image.new("RGB", (W, H), FONDO)
    d = ImageDraw.Draw(im)
    if paso:
        d.ellipse((40, 40, 104, 104), fill=AMARILLO)
        d.text((72, 72), str(paso), font=letra(34), fill=FONDO, anchor="mm")
    centrado(d, 150, titulo, letra(40), TEXTO)
    centrado(d, 206, detalle, letra(27, False), GRIS)
    return im


def con_pagina(paso, titulo, detalle, indice):
    im = base(paso, titulo, detalle)
    im.paste(pagina(indice), (90, 260))
    return im


def pildora(d, caja, texto, fondo, color, tam=30):
    d.rounded_rectangle(caja, radius=(caja[3] - caja[1]) / 2, fill=fondo)
    d.text(((caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2), texto, font=letra(tam), fill=color, anchor="mm")


# Cada escena: (imagen, segundos, punto que se toca o None)
escenas = []


def escena(im, segundos, toque=None):
    escenas.append((im, segundos, toque))


def en_pantalla(p):
    return (90 + p[0], 260 + p[1])


logo = Image.open(AQUI / "logo.png").resize((420, 420), Image.LANCZOS)
im = Image.new("RGB", (W, H), FONDO)
im.paste(logo, (150, 250), logo)
d = ImageDraw.Draw(im)
centrado(d, 780, "Guía rápida", letra(64), TEXTO)
centrado(d, 860, "Catálogo 3D de Flemin", letra(32, False), AMARILLO)
escena(im, 3)

escena(con_pagina(1, "Buscar en MakerWorld", "En la portada, toca el botón grande", 0), 4.5, en_pantalla((270, 120)))

escena(con_pagina(2, "Elige una categoría", "En el índice, toca un nombre y salta", 1), 4.5,
       en_pantalla(buscar("Dragon Ball Z")[1]))

i, punto = buscar("Pedir", 3)
escena(con_pagina(3, "¿Te gustó algo?", "Toca «Pedir» y se abre WhatsApp", i), 4.5, en_pantalla(punto))

# Buscar una palabra dentro del PDF (depende del lector del celular).
im = base(4, "Buscar en este PDF", "Ábrelo en Drive o Adobe y toca la lupa")
d = ImageDraw.Draw(im)
pildora(d, (80, 300, 640, 380), "Goku", TARJETA, TEXTO)
d.ellipse((560, 320, 594, 354), outline=AMARILLO, width=6)
d.line((590, 350, 612, 372), fill=AMARILLO, width=7)
mini = pagina(buscar("Goku", 3)[0]).resize((432, 768), Image.LANCZOS)
im.paste(mini, (144, 420))
escena(im, 5, (577, 340))

i, punto = buscar("Dragon Ball", buscar("Fidgets")[0])
r = doc[i].search_for("Dragon Ball")[1]  # [0] es el título del tema; [1], el botón
punto = ((r.x0 + r.x1) / 2 * ESCALA, (r.y0 + r.y1) / 2 * ESCALA)
escena(con_pagina(5, "Toca un tema", "Cada botón abre esa búsqueda", i), 4.5, en_pantalla(punto))


def web(paso, titulo, detalle, palabra):
    """Dibujo simplificado de MakerWorld (no es una captura)."""
    im = base(paso, titulo, detalle)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((60, 270, 660, 1190), radius=36, fill=TARJETA)
    centrado(d, 320, "makerworld.com", letra(24, False), GRIS)
    pildora(d, (90, 355, 630, 425), palabra, FONDO, TEXTO)
    for n in range(4):
        x, y = 90 + (n % 2) * 280, 460 + (n // 2) * 350
        d.rounded_rectangle((x, y, x + 260, y + 260), radius=24, fill="#2A3340")
        d.polygon([(x + 130, y + 60), (x + 195, y + 100), (x + 195, y + 170), (x + 130, y + 210),
                   (x + 65, y + 170), (x + 65, y + 100)], outline=AZUL, width=6)
        d.rounded_rectangle((x + 6, y + 280, x + 200, y + 298), radius=9, fill=GRIS)
    centrado(d, 1230, "Imagen de ejemplo", letra(20, False), GRIS)
    return im


escena(web(6, "Busca otra cosa", "Toca el buscador y escribe (mejor en inglés)", "jewelry box"), 5, (360, 390))
escena(web(7, "Abre un modelo", "Toca la foto para ver detalles y medidas", "jewelry box"), 4.5, (220, 590))

im = base(8, "¡Lo imprimimos por ti!", "Encuentra tu modelo y envíanos el enlace")
d = ImageDraw.Draw(im)
pildora(d, (60, 300, 660, 400), "¿Qué estás buscando?", TARJETA, TEXTO, 36)
for n, t in enumerate(["1. Búscalo en MakerWorld", "2. Copia el enlace", "3. Envíalo por WhatsApp"]):
    pildora(d, (60, 500 + n * 150, 660, 610 + n * 150), t, TARJETA, AMARILLO, 34)
pildora(d, (60, 990, 660, 1110), "Nosotros lo imprimimos", VERDE, "white", 40)
escena(im, 6)

im = base(9, "Antes de pedir", "Revisa estas 3 cosas")
d = ImageDraw.Draw(im)
for n, (t, s) in enumerate([("Enlace", "Copia la dirección del modelo"),
                            ("Licencia", "Debe permitir imprimirlo para ti"),
                            ("Detalles", "Dinos tamaño y colores")]):
    y = 330 + n * 240
    d.rounded_rectangle((60, y, 660, y + 190), radius=32, fill=TARJETA)
    centrado(d, y + 65, t, letra(44), AMARILLO)
    centrado(d, y + 135, s, letra(30, False), TEXTO)
escena(im, 5.5)

im = Image.new("RGB", (W, H), FONDO)
chico = logo.resize((300, 300), Image.LANCZOS)
im.paste(chico, (210, 300), chico)
d = ImageDraw.Draw(im)
centrado(d, 720, "¡Listo!", letra(70), TEXTO)
centrado(d, 800, "Escríbenos por WhatsApp", letra(32, False), GRIS)
pildora(d, (140, 880, 580, 970), "+593 97 952 3040", VERDE, "white", 36)
escena(im, 4)

# ---------- Voz y música ----------
NARRACION = [
    "Guía rápida del catálogo 3D de Flemin.",
    "Uno. En la portada, toca el botón grande para buscar en MakerWorld.",
    "Dos. En el índice, toca una categoría para saltar a ella.",
    "Tres. Si algo te gusta, toca Pedir y se abre WhatsApp.",
    "Cuatro. Para buscar en este PDF, ábrelo en Drive o en Adobe y toca la lupa.",
    "Cinco. Toca un tema y se abre esa búsqueda.",
    "Seis. En el buscador de MakerWorld escribe cualquier cosa que imagines. Casi siempre vas a encontrar el modelo que deseas.",
    "Siete. Toca la foto de un modelo para ver sus detalles.",
    "Ocho. ¿Lo encontraste? Copia el enlace, envíalo por WhatsApp, y nosotros lo imprimimos por ti.",
    "Nueve. La licencia del modelo debe permitirlo. Dinos también el tamaño y los colores.",
    "¡Listo! Escríbenos por WhatsApp.",
]
assert len(NARRACION) == len(escenas)
HZ = 44100
VOZ = "Microsoft Sabina Desktop"  # voz en español que trae Windows


def leer_wav(ruta):
    with wave.open(str(ruta)) as w:
        assert w.getframerate() == HZ and w.getnchannels() == 1
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768


tmp = Path(tempfile.mkdtemp())
(tmp / "textos.json").write_text(json.dumps(NARRACION), encoding="utf-8")
(tmp / "voz.ps1").write_text(f"""
Add-Type -AssemblyName System.Speech
$v = New-Object System.Speech.Synthesis.SpeechSynthesizer
$v.SelectVoice('{VOZ}')
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo({HZ}, 16, 1)
$t = Get-Content -Raw -Encoding UTF8 "$PSScriptRoot/textos.json" | ConvertFrom-Json
for ($i = 0; $i -lt $t.Count; $i++) {{ $v.SetOutputToWaveFile("$PSScriptRoot/$i.wav", $f); $v.Speak($t[$i]) }}
$v.Dispose()
""", encoding="utf-8-sig")
subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(tmp / "voz.ps1")], check=True)
voces = [leer_wav(tmp / f"{i}.wav") for i in range(len(NARRACION))]
# Cada escena dura lo que necesite la voz.
escenas = [(im, max(seg, len(v) / HZ + 0.9), toque) for (im, seg, toque), v in zip(escenas, voces)]
cuadros = [int(seg * FPS) for _, seg, _ in escenas]
muestras = sum(cuadros) * HZ // FPS


def nota(midi, segundos, ataque):
    t = np.arange(int(segundos * HZ)) / HZ
    f = 440 * 2 ** ((midi - 69) / 12)
    onda = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / ataque) * np.minimum(1, (segundos - t) / (segundos * 0.4))
    return onda * env


# Música propia (sin derechos de terceros): Do, Sol, La menor, Fa con arpegio.
musica = np.zeros(muestras + HZ * 4)
acordes = [(48, 64, 67, 72), (43, 62, 67, 71), (45, 64, 69, 72), (41, 65, 69, 72)]
for n in range(math.ceil(muestras / (HZ * 2.4))):
    bajo, *altas = acordes[n % 4]
    ini = int(n * 2.4 * HZ)
    for m in [bajo] + altas:
        x = nota(m, 2.6, 0.25) * (0.16 if m == bajo else 0.07)
        musica[ini:ini + len(x)] += x
    for k, m in enumerate(altas + altas[::-1][1:] + altas[1:2]):
        x = nota(m + 12, 0.45, 0.01) * 0.09
        a = ini + int(k * 0.4 * HZ)
        musica[a:a + len(x)] += x
musica = musica[:muestras]

voz = np.zeros(muestras)
inicio = 0
for v, n in zip(voces, cuadros):
    a = inicio * HZ // FPS + int(0.35 * HZ)
    voz[a:a + len(v)] += v[:muestras - a]
    inicio += n
# La música baja mientras se habla.
activa = (np.abs(voz) > 0.01).astype(float)
# Media móvil por suma acumulada (np.convolve aquí tardaba muchísimo).
k = HZ // 3
acum = np.cumsum(np.concatenate([np.zeros(k // 2 + 1), activa, np.zeros(k - k // 2)]))
activa = np.clip((acum[k:k + muestras] - acum[:muestras]) / k * 3, 0, 1)
mezcla = voz * 0.95 + musica * (0.55 - 0.38 * activa)
borde = np.minimum(1, np.minimum(np.arange(muestras), np.arange(muestras)[::-1]) / HZ)
mezcla *= borde
mezcla *= 0.95 / np.abs(mezcla).max()
with wave.open(str(tmp / "mezcla.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(HZ)
    w.writeframes((mezcla * 32767).astype(np.int16).tobytes())

ffmpeg = subprocess.Popen(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
     "-r", str(FPS), "-i", "-", "-i", str(tmp / "mezcla.wav"), "-c:a", "aac", "-b:a", "128k", "-c:v", "libx264", "-preset", "medium", "-crf", "23",
     "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(SALIDA)],
    stdin=subprocess.PIPE)
for imagen, segundos, toque in escenas:
    total = int(segundos * FPS)
    for f in range(total):
        cuadro = imagen.copy()
        if toque and f > FPS:  # primero se lee, luego aparece el toque
            fase = ((f - FPS) % 36) / 36
            x, y = toque
            d = ImageDraw.Draw(cuadro, "RGBA")
            r = 26 + 56 * fase
            d.ellipse((x - r, y - r, x + r, y + r), outline=(255, 90, 140, int(255 * (1 - fase))), width=8)
            r = 22 - 5 * math.sin(fase * math.pi)
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 90, 140, 190), outline="white", width=4)
        # Entrada y salida suaves de cada escena.
        alfa = min(1, (f + 1) / 9, (total - f) / 9)
        if alfa < 1:
            cuadro = Image.blend(Image.new("RGB", (W, H), FONDO), cuadro, alfa)
        ffmpeg.stdin.write(cuadro.tobytes())
ffmpeg.stdin.close()
assert ffmpeg.wait() == 0
print(f"{sum(s for _, s, _ in escenas):.0f} s, {SALIDA.stat().st_size / 1e6:.1f} MB")
