"""Recorta las fuentes tipográficas a los signos que usan los nombres y las guarda en public/fuentes/ como woff2.

Uso: python preparar_fuentes.py CARPETA_DE_LETRAS CARPETA_PUBLICA     (necesita fonttools y brotli)
Avisa si algún nombre usa un signo que ninguna fuente trae.
"""
import json
import shutil
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

# archivo de salida: (archivo de entrada, culturas que la usan, licencia)
ESCRITURAS = {
    "china": ("sc.ttf", ["chinese", "korean"], "notosanssc"),  # la coreana no trae seis caracteres chinos
    "japonesa": ("jp.ttf", ["japanese"], "notosansjp"),
    "coreana": ("kr.ttf", ["korean"], "notosanskr"),
    "tibetana": ("bo.ttf", ["tibetan"], "notoseriftibetan"),
    "devanagari": ("hi.ttf", ["indian"], "notosansdevanagari"),
    "arabe": ("ar.ttf", ["arabic_al-sufi"], "notonaskharabic"),
    "latina": ("sans.ttf", ["indian"], "notosans"),  # ṁ y el anillo de r̥, que Alegreya Sans no trae
    "cuneiforme": ("xsux.ttf", ["babylonian_mulapin"], "notosanscuneiform"),
}
LATINAS = {"regular": "AlegreyaSans-Regular.ttf", "media": "AlegreyaSans-Medium.ttf", "negrita": "AlegreyaSans-Bold.ttf", "cursiva": "AlegreyaSans-Italic.ttf"}
BASICOS = set(range(0x20, 0x250)) | set(range(0x2B0, 0x370)) | set(range(0x400, 0x460)) | set(range(0x1E00, 0x1F00)) | set(range(0x2010, 0x2040)) | {0x2212, 0xB0, 0x2032}


def textos(datos, id_):
    f = json.load(open(datos / f"{id_}.json", encoding="utf8"))
    lista = f.get("constelaciones") or json.load(open(datos / f["original"] / "index.json", encoding="utf8"))["constellations"]
    for c in lista:
        n = c["common_name"]
        yield from (t for t in (n.get("native"), n.get("pronounce"), n.get("english"), c.get("es")) if t)


def recortar(entrada, salida, codigos):
    fuente = TTFont(entrada)
    if "fvar" in fuente:
        instantiateVariableFont(fuente, {e.axisTag: 400 if e.axisTag == "wght" else e.defaultValue for e in fuente["fvar"].axes}, inplace=True)
    op = subset.Options(layout_features=["*"], flavor="woff2", notdef_outline=True, hinting=False)
    s = subset.Subsetter(op)
    s.populate(unicodes=codigos)
    s.subset(fuente)
    fuente.flavor = "woff2"
    fuente.save(salida)
    return set(fuente.getBestCmap())


def main(letras, publica):
    datos, salida = publica / "datos/culturas", publica / "fuentes"
    if salida.exists():
        shutil.rmtree(salida)
    salida.mkdir(parents=True)
    latinos = set()
    for nombre, archivo in LATINAS.items():
        latinos = recortar(letras / archivo, salida / f"alegreya-sans-{nombre}.woff2", BASICOS)
    shutil.copyfile(letras / "OFL-alegreyasans.txt", salida / "OFL-alegreyasans.txt")
    cubiertos = {}
    for nombre, (archivo, ids, licencia) in ESCRITURAS.items():
        usados = {ord(x) for i in ids for t in textos(datos, i) for x in t}
        if nombre == "latina":
            usados = {ord(x) for x in "mMrRlL"} | {x for x in usados if x in (0x1E41, 0x325)}
        codigos = recortar(letras / archivo, salida / f"noto-{nombre}.woff2", usados)
        shutil.copyfile(letras / f"OFL-{licencia}.txt", salida / f"OFL-{licencia}.txt")
        for i in ids:
            cubiertos[i] = cubiertos.get(i, set()) | codigos
    for c in json.load(open(datos / "indice.json", encoding="utf8")):
        usados = {x for t in textos(datos, c["id"]) for x in t}
        faltan = {x for x in usados if ord(x) not in latinos | cubiertos.get(c["id"], set()) and not x.isspace()}
        if faltan:
            print("SIN SIGNO", c["id"], [f"{x} U+{ord(x):04X}" for x in faltan])
    for f in sorted(salida.glob("*.woff2")):
        print(f.name, f.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
