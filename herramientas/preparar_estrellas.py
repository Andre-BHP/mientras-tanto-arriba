"""Convierte los catálogos bajados en archivos chicos para la página.

Uso: python preparar_estrellas.py CARPETA_DE_FUENTES CARPETA_DE_SALIDA

Espera en CARPETA_DE_FUENTES:
  d3c/stars.8.json, d3c/mw.json       ofrohn/d3-celestial, BSD-3
  fuentes/hip_faltan.tsv              Hipparcos, VizieR I/239
  fuentes/hip_pm.tsv                  Hipparcos, VizieR I/239: HIP, pmRA, pmDE de todo el catálogo
  vsop/VSOP87D.{mer,ven,ear,mar,jup,sat}   Bureau des Longitudes, 1988
"""
import base64
import json
import sys
from pathlib import Path

import numpy as np

ANCHO, ALTO = 480, 240  # rejilla de la Vía Láctea: 0.75 grados por celda
# Solo se guarda el movimiento propio de las estrellas que se mueven 100 milisegundos de arco por año o más:
# las demás se corren menos de 10" entre 1900 y 2100, mucho menos que un pixel.
MOVIMIENTO_MINIMO = 100


def estrellas(ent):
    filas = {}
    for f in json.load(open(ent / "d3c/stars.8.json", encoding="utf8"))["features"]:
        ra, dec = f["geometry"]["coordinates"]
        bv = f["properties"].get("bv")
        filas[f["id"]] = (ra % 360, dec, f["properties"]["mag"], float(bv) if bv not in ("", None) else None)
    agregadas = 0
    for linea in open(ent / "fuentes/hip_faltan.tsv", encoding="utf8"):
        p = linea.split("\t")
        if linea.startswith("#") or not p[0].strip().isdigit():
            continue
        hip = int(p[0])
        if hip not in filas:
            filas[hip] = (float(p[1]), float(p[2]), float(p[3]), float(p[4]) if p[4].strip() else None)
            agregadas += 1
    orden = sorted(filas.items(), key=lambda x: x[1][2])  # de la más brillante a la más tenue
    print(len(orden), "estrellas;", agregadas, "agregadas de Hipparcos")
    pm = {}
    for linea in open(ent / "fuentes/hip_pm.tsv", encoding="utf8"):
        p = linea.split("\t")
        if len(p) >= 3 and p[0].strip().isdigit() and p[1].strip() and p[2].strip():
            pm[int(p[0])] = (float(p[1]), float(p[2]))
    # Las posiciones de d3-celestial ya están en la época 2000: de ahí se corren con el movimiento propio.
    mov = []
    for i, (h, _) in enumerate(orden):
        if h in pm and (pm[h][0] ** 2 + pm[h][1] ** 2) ** 0.5 >= MOVIMIENTO_MINIMO:
            mov += [i, round(pm[h][0]), round(pm[h][1])]
    print(len(mov) // 3, "estrellas con movimiento propio")
    return {
        "fuente": "ofrohn/d3-celestial, data/stars.8.json (BSD-3). "
        f"{agregadas} estrellas más, del catálogo Hipparcos (ESA 1997, VizieR I/239).",
        "licencia": "BSD-3-Clause, Copyright (c) 2015, Olaf Frohn. Texto completo en LICENCIA-d3-celestial.txt",
        "hip": [h for h, _ in orden],
        "ar": [round(v[0], 4) for _, v in orden],
        "dec": [round(v[1], 4) for _, v in orden],
        "mag": [round(v[2], 2) for _, v in orden],
        "bv": [None if v[3] is None else round(v[3], 2) for _, v in orden],
        "movimiento": "Movimiento propio de Hipparcos (ESA 1997, VizieR I/239), en milisegundos de arco por año: "
        f"lugar en la lista, en ascensión recta (ya multiplicado por cos dec) y en declinación. Solo las de {MOVIMIENTO_MINIMO} o más.",
        "mov": mov,
    }


def via_lactea(ent):
    """Pasa los cinco contornos a una rejilla de brillo, para dibujarla suave en cualquier proyección."""
    total = np.zeros((ALTO, ANCHO))
    dec = 90 - (np.arange(ALTO) + 0.5) * 180 / ALTO
    ar = (np.arange(ANCHO) + 0.5) * 360 / ANCHO - 180
    X, Y = np.meshgrid(ar, dec)
    for f in json.load(open(ent / "d3c/mw.json", encoding="utf8"))["features"]:
        dentro = np.zeros((ALTO, ANCHO), bool)
        for poligono in f["geometry"]["coordinates"]:
            for anillo in poligono:
                a = np.array(anillo, float)
                # se deshace el salto de 180 a -180 para que cada anillo sea continuo
                lon = np.degrees(np.unwrap(np.radians(a[:, 0])))
                vueltas = round((lon[-1] - lon[0]) / 360)
                la = a[:, 1]
                if vueltas:  # rodea todo el cielo: se cierra por el polo norte; dos orillas dejan la banda entre ellas
                    lon = np.concatenate([lon, [lon[-1], lon[0]]])
                    la = np.concatenate([la, [90, 90]])
                for corr in (-720, -360, 0, 360, 720):
                    if lon.max() + corr < -180 or lon.min() + corr > 180:
                        continue
                    dentro ^= _dentro(X, Y, lon + corr, la)
        # cada contorno se suaviza aparte: el de afuera mucho, para que no tenga orilla; los del centro, casi nada
        total += _suavizar(dentro.astype(float), {"ol1": 26, "ol2": 9, "ol3": 5}.get(f["id"], 2))
        print("  contorno", f["id"], f"{dentro.mean():.3f} del cielo plano")
    total /= total.max()
    return {
        "fuente": "ofrohn/d3-celestial, data/mw.json (BSD-3), convertido a rejilla de brillo",
        "licencia": "BSD-3-Clause, Copyright (c) 2015, Olaf Frohn",
        "ancho": ANCHO,
        "alto": ALTO,
        "brillo": base64.b64encode((total * 255).round().astype(np.uint8).tobytes()).decode(),
    }, total


def _suavizar(a, veces):
    """Promedio de 3 por 3 celdas repetido, dando la vuelta en ascensión recta."""
    for _ in range(veces):
        a = (np.roll(a, 1, 1) + a + np.roll(a, -1, 1)) / 3
        m = np.pad(a, ((1, 1), (0, 0)), mode="edge")
        a = (m[:-2] + m[1:-1] + m[2:]) / 3
    return a


def _dentro(X, Y, px, py):
    r = np.zeros(X.shape, bool)
    x2, y2 = np.roll(px, -1), np.roll(py, -1)
    for xa, ya, xb, yb in zip(px, py, x2, y2):
        if ya == yb:
            continue
        filas = (Y[:, 0] >= min(ya, yb)) & (Y[:, 0] < max(ya, yb))
        if filas.any():
            r[filas] ^= X[filas] < xa + (Y[filas] - ya) * (xb - xa) / (yb - ya)
    return r


def planetas(ent, minimo=2e-6):
    """Series VSOP87D (L, B y R por fecha), sin los términos menores a `minimo` radianes."""
    nombres = {"mer": "mercurio", "ven": "venus", "ear": "tierra", "mar": "marte", "jup": "jupiter", "sat": "saturno"}
    salida, n = {}, 0
    for ext, nombre in nombres.items():
        series = {"L": [], "B": [], "R": []}
        for linea in open(ent / f"vsop/VSOP87D.{ext}", encoding="ascii"):
            if "VSOP87" in linea:
                i = linea.index("VARIABLE") + 9
                var = "LBR"[int(linea[i]) - 1]
                series[var].append([])
                continue
            a, b, c = (float(x) for x in linea[79:].split())
            if abs(a) >= minimo:
                series[var][-1].append([round(a, 8), round(b, 5), round(c, 5)])
                n += 1
        salida[nombre] = series
    print(n, "términos de VSOP87D")
    return {"fuente": "VSOP87D, P. Bretagnon y G. Francou, Bureau des Longitudes, 1988 (IMCCE). Términos de 2e-6 o más.", "planetas": salida}


if __name__ == "__main__":
    ent, sal = Path(sys.argv[1]), Path(sys.argv[2])
    sal.mkdir(parents=True, exist_ok=True)

    def guardar(nombre, datos):
        (sal / nombre).write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(nombre, (sal / nombre).stat().st_size // 1024, "KB")

    guardar("estrellas.json", estrellas(ent))
    via, _ = via_lactea(ent)
    guardar("via-lactea.json", via)
    guardar("planetas.json", planetas(ent))
    (sal / "LICENCIA-d3-celestial.txt").write_text((ent / "d3c/LICENSE").read_text(encoding="utf8"), encoding="utf8")
