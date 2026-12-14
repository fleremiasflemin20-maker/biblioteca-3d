"""Video desde el inicio, con capturas reales (vertical, con voz de Windows y música propia) que enseña a usar el catálogo.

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
SALIDA = AQUI / "Guia-desde-inicio.mp4"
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


# ---------- Escenas con capturas reales ----------
def en_pantalla(p):
    return (90 + p[0], 260 + p[1])


def captura(paso, titulo, detalle, nombre):
    im = base(paso, titulo, detalle)
    foto = Image.open(AQUI / "capturas" / nombre).convert("RGB").resize((444, 960), Image.LANCZOS)
    im.paste(foto, (138, 260))
    ImageDraw.Draw(im).rounded_rectangle((134, 256, 586, 1224), radius=14, outline="#2F3845", width=4)
    return im


def punto(x, y):
    """De coordenadas de la captura (634x1372) a coordenadas del video."""
    return (138 + x * 444 / 634, 260 + y * 960 / 1372)


logo = Image.open(AQUI / "logo.png").resize((420, 420), Image.LANCZOS)
im = Image.new("RGB", (W, H), FONDO)
im.paste(logo, (150, 250), logo)
d = ImageDraw.Draw(im)
centrado(d, 780, "Desde el inicio", letra(60), TEXTO)
centrado(d, 860, "Busca, copia y pide tu modelo", letra(32, False), AMARILLO)
escena(im, 3)

escena(captura(1, "Abre el enlace", "Toca «Ver catálogo»", "web.jpg"), 4, punto(317, 676))
escena(con_pagina(2, "Busca desde el catálogo", "Botón grande y luego un tema", 0), 5, en_pantalla((270, 120)))
escena(captura(3, "Entra a MakerWorld", "Toca el buscador", "mw_inicio.jpg"), 4, punto(250, 148))
escena(captura(4, "Escribe lo que quieras", "Toca el modelo que te guste", "mw_busqueda.jpg"), 5, punto(317, 970))
escena(captura(5, "Mira el modelo", "Fotos y detalles", "mw_modelo.jpg"), 4, punto(237, 815))

im = captura(6, "Copia el enlace", "Desde la barra de tu navegador", "mw_modelo.jpg")
d = ImageDraw.Draw(im)
pildora(d, (80, 290, 640, 380), "makerworld.com/es/models/2512640…", "#F5F3EA", FONDO, 24)
pildora(d, (230, 410, 490, 490), "Copiar", AMARILLO, FONDO, 34)
escena(im, 5, (360, 450))

escena(captura(7, "Vuelve al catálogo", "Toca «Pide tu modelo»", "web.jpg"), 4, punto(317, 805))
escena(captura(8, "Pega el enlace", "Y escribe color y tamaño", "pedir.jpg"), 5, punto(317, 571))
escena(captura(9, "Envía tu pedido", "Nosotros lo imprimimos", "pedir.jpg"), 5.5, punto(317, 861))

im = Image.new("RGB", (W, H), FONDO)
chico = logo.resize((300, 300), Image.LANCZOS)
im.paste(chico, (210, 300), chico)
d = ImageDraw.Draw(im)
centrado(d, 720, "¡Listo!", letra(70), TEXTO)
centrado(d, 800, "Escríbenos por WhatsApp", letra(32, False), GRIS)
pildora(d, (140, 880, 580, 970), "097 952 3040", VERDE, "white", 40)
escena(im, 4)

# ---------- Voz y música ----------
NARRACION = [
    "Guía desde el inicio: cómo encontrar tu modelo y pedirlo.",
    "Uno. Abre el enlace del catálogo y toca Ver catálogo.",
    "Dos. En la portada, toca el botón grande, Buscar en MakerWorld, y elige un tema.",
    "Tres. También puedes entrar a MakerWorld y tocar el buscador.",
    "Cuatro. Escribe lo que quieras, mejor en inglés. Toca el modelo que te guste.",
    "Cinco. Mira sus fotos y sus detalles.",
    "Seis. Copia la dirección del modelo desde la barra de tu navegador.",
    "Siete. Vuelve al catálogo y toca, Pide tu modelo.",
    "Ocho. Toca, Pegar enlace copiado, y escribe el color y el tamaño.",
    "Nueve. Toca, Enviar pedido por WhatsApp. Nosotros lo imprimimos, si su licencia lo permite.",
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
