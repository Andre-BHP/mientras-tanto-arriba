"""Lee un archivo .po de gettext sin librerías. Devuelve {(contexto, msgid): msgstr}, sin las traducciones dudosas (fuzzy)."""
import re


def leer_po(ruta):
    salida, actual, campo, dudosa = {}, {}, None, False

    def cerrar():
        if actual.get("msgid") and actual.get("msgstr") and not dudosa:
            salida[(actual.get("msgctxt", ""), actual["msgid"])] = actual["msgstr"]

    for linea in open(ruta, encoding="utf8"):
        linea = linea.rstrip("\n")
        if not linea.strip():
            cerrar()
            actual, campo, dudosa = {}, None, False
        elif linea.startswith("#,"):
            dudosa = "fuzzy" in linea
        elif linea.startswith("#"):
            continue
        else:
            m = re.match(r'(msgctxt|msgid|msgstr)\s+"(.*)"$', linea)
            if m:
                campo = m[1]
                actual[campo] = _texto(m[2])
            else:
                m = re.match(r'"(.*)"$', linea)
                if m and campo:
                    actual[campo] += _texto(m[1])
    cerrar()
    return salida


def _texto(t):
    return t.replace('\\"', '"').replace("\\n", "\n").replace("\\t", "\t").replace("\\r", "").replace("\\\\", "\\")


def leer_po_comentado(ruta):
    """Como leer_po, pero devuelve [(comentario, msgid, msgstr)]: el comentario («#.») dice de qué cultura y qué constelación es."""
    salida, actual, campo, dudosa, nota = [], {}, None, False, ""

    def cerrar():
        if actual.get("msgid") and actual.get("msgstr") and not dudosa:
            salida.append((nota, actual["msgid"], actual["msgstr"]))

    for linea in open(ruta, encoding="utf8"):
        linea = linea.rstrip("\n")
        if not linea.strip():
            cerrar()
            actual, campo, dudosa, nota = {}, None, False, ""
        elif linea.startswith("#."):
            nota = (nota + " " + linea[2:].strip()).strip()
        elif linea.startswith("#,"):
            dudosa = "fuzzy" in linea
        elif linea.startswith("#"):
            continue
        else:
            m = re.match(r'(msgctxt|msgid|msgstr)\s+"(.*)"$', linea)
            if m:
                campo = m[1]
                actual[campo] = _texto(m[2])
            else:
                m = re.match(r'"(.*)"$', linea)
                if m and campo:
                    actual[campo] += _texto(m[1])
    cerrar()
    return salida
