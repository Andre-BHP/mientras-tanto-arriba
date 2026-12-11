"""Arma public/datos/mapa.json: tierra y fronteras de Natural Earth (dominio público) y el territorio de cada cultura.

Uso: python preparar_mapa.py <carpeta con ne_50m_land.geojson y ne_50m_admin_0_boundary_lines_land.geojson> <public/datos>

Las líneas se adelgazan con Douglas-Peucker (se quitan los puntos que se apartan menos de 0.04 grados de la recta) y se
guardan como enteros en centésimas de grado. Los territorios de las culturas CC BY-ND no se copian: la página lee su
territory.geojson intacto.
"""
import json
import sys
from pathlib import Path

TOLERANCIA = 0.04


def douglas(p, tol):
    if len(p) < 3:
        return p
    (x0, y0), (x1, y1) = p[0], p[-1]
    dx, dy = x1 - x0, y1 - y0
    largo = (dx * dx + dy * dy) ** 0.5
    peor, i_peor = -1, 0
    for i in range(1, len(p) - 1):
        x, y = p[i]
        d = abs(dy * (x - x0) - dx * (y - y0)) / largo if largo else ((x - x0) ** 2 + (y - y0) ** 2) ** 0.5
        if d > peor:
            peor, i_peor = d, i
    if peor <= tol:
        return [p[0], p[-1]]
    return douglas(p[: i_peor + 1], tol)[:-1] + douglas(p[i_peor:], tol)


def anillos(geom):
    if geom["type"] == "Polygon":
        return geom["coordinates"]
    if geom["type"] == "MultiPolygon":
        return [a for pol in geom["coordinates"] for a in pol]
    if geom["type"] == "LineString":
        return [geom["coordinates"]]
    if geom["type"] == "MultiLineString":
        return geom["coordinates"]
    return []


def entero(anillo, cerrado):
    a = douglas([tuple(q[:2]) for q in anillo], TOLERANCIA)
    if cerrado and len(a) < 4:
        return None
    return [v for q in a for v in (round(q[0] * 100), round(q[1] * 100))]


def main(ent, sal):
    tierra = [x for f in json.load(open(ent / "ne_50m_land.geojson", encoding="utf8"))["features"] for a in anillos(f["geometry"]) if (x := entero(a, True))]
    fronteras = [x for f in json.load(open(ent / "ne_50m_admin_0_boundary_lines_land.geojson", encoding="utf8"))["features"] for a in anillos(f["geometry"]) if (x := entero(a, False))]
    culturas = {}
    for archivo in sorted((sal / "culturas").glob("*.json")):
        ficha = json.load(open(archivo, encoding="utf8"))
        if not isinstance(ficha, dict):
            continue
        entrada = {}
        if ficha.get("territorio"):
            entrada["territorio"] = [x for t in ficha["territorio"] for a in anillos({"type": t["tipo"], "coordinates": t["coordenadas"]}) if (x := entero(a, True))]
        if ficha.get("punto"):
            entrada["punto"] = ficha["punto"]
        if ficha.get("original"):
            entrada["original"] = ficha["original"]
        culturas[ficha["id"]] = entrada
    datos = {
        "fuente": "Natural Earth 1:50m, land y admin_0_boundary_lines_land, dominio público. https://www.naturalearthdata.com/",
        "tierra": tierra, "fronteras": fronteras, "culturas": culturas,
    }
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    (sal / "mapa.json").write_text(texto, encoding="utf8")
    print(len(tierra), "costas,", len(fronteras), "fronteras,", len(texto) // 1024, "KB")


if __name__ == "__main__":
    sys.setrecursionlimit(20000)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
