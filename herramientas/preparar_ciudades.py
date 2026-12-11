"""Arma public/datos/ciudades.txt con cities1000 de GeoNames (CC BY 4.0).

Uso: python preparar_ciudades.py <carpeta con cities1000.txt y admin1CodesASCII.txt> <public/datos>

Formato, una línea por renglón, separado por tabuladores:
- Renglón 1: zonas horarias (IANA), separadas por tabulador.
- Renglón 2: estados o provincias, "código país.código estado=nombre", separados por tabulador.
- Después, una ciudad por renglón: nombre, país, estado, latitud, longitud, zona (número), población (base 36),
  nombre en español si es distinto, y otros nombres en español y abreviaturas separados por "|" (así se halla «Ciudad de México», «CDMX» o «Nueva York»).
  Salen de alternateNamesV2.zip de GeoNames, filtrado antes a los renglones con idioma «es» o «abbr» (alt-es.txt).
Se quitan los barrios (PPLX) y los lugares abandonados, históricos o destruidos. Coordenadas con 3 decimales: unos 100 m.
"""

import shutil
import sys
import unicodedata
from pathlib import Path

FUERA = {"PPLX", "PPLH", "PPLQ", "PPLW"}


def plano(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def base36(n):
    d, s = "0123456789abcdefghijklmnopqrstuvwxyz", ""
    while True:
        n, r = divmod(n, 36)
        s = d[r] + s
        if n == 0:
            return s


def main(ent, sal):
    estados = {}
    for linea in open(ent / "admin1CodesASCII.txt", encoding="utf8"):
        p = linea.rstrip("\n").split("\t")
        estados[p[0]] = p[1]
    espanol = {}
    for linea in open(ent / "alt-es.txt", encoding="utf8"):
        p = linea.rstrip("\n").split("\t")
        historico = len(p) > 7 and p[7] == "1"
        if not historico and 1 < len(p[3]) < 50 and p[6] != "1":
            # Primero el nombre preferido en español; las abreviaturas al final.
            espanol.setdefault(p[1], []).append((p[2] != "es", p[4] != "1", p[3]))
    zonas, usadas, filas = {}, set(), []
    for linea in open(ent / "cities1000.txt", encoding="utf8"):
        p = linea.rstrip("\n").split("\t")
        if p[7] in FUERA or not p[17]:
            continue
        nombre, pais, estado, pob = p[1], p[8], p[10], int(p[14] or 0)
        nombres = sorted(espanol.get(p[0], []))
        en_espanol = next((n for abbr, _, n in nombres if not abbr), "")
        otros, vistos = [], {plano(nombre), plano(en_espanol)}
        for _, _, o in nombres:
            if plano(o) not in vistos:
                vistos.add(plano(o))
                otros.append(o)
        z = zonas.setdefault(p[17], len(zonas))
        clave = f"{pais}.{estado}"
        if clave in estados:
            usadas.add(clave)
        filas.append((pob, "\t".join([nombre, pais, estado if clave in estados else "", f"{float(p[4]):.3f}", f"{float(p[5]):.3f}", str(z), base36(pob), en_espanol if plano(en_espanol) != plano(nombre) else "", "|".join(otros)])))
    filas.sort(key=lambda f: -f[0])
    texto = "\t".join(zonas) + "\n" + "\t".join(f"{k}={estados[k]}" for k in sorted(usadas)) + "\n" + "\n".join(f[1].rstrip("\t") for f in filas) + "\n"
    (sal / "ciudades.txt").write_text(texto, encoding="utf8", newline="\n")
    shutil.copyfile(Path(__file__).with_name("LICENCIA-geonames.txt"), sal / "LICENCIA-geonames.txt")
    print(len(filas), "ciudades,", len(zonas), "zonas,", len(texto.encode()) // 1024, "KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
