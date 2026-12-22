"""Arma un archivo por cultura, con autores, fuente y licencia adentro.

Uso: python preparar_culturas.py CARPETA_DE_FUENTES CARPETA_DE_SALIDA

- Licencias que permiten cambios: todo va en <id>.json (constelaciones, nombres en español, descripción, territorio).
- Licencia CC BY-ND: los archivos de Stellarium se copian intactos a nd/<id>/ y <id>.json solo los señala.
- Culturas propias: salen de datos/propias/.
"""
import html
import json
import re
import os
import shutil
import sys
from pathlib import Path

import unicodedata

from leer_po import leer_po, leer_po_comentado

COMMIT = "0cdd458e6bfdef492f856aa3bc01346ccc8c253f"
AQUI = Path(__file__).parent
BY_SA4 = ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
BY_SA3 = ("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/")
BY4 = ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")
BY_ND = ("CC BY-ND 4.0", "https://creativecommons.org/licenses/by-nd/4.0/")
BY_NC_SA = ("CC BY-NC-SA 4.0", "https://creativecommons.org/licenses/by-nc-sa/4.0/")
GPL2 = ("GNU GPL v2.0", "https://www.gnu.org/licenses/old-licenses/gpl-2.0.html")
SAAO = "Suki Lock, para el Observatorio Astronómico Sudafricano (SAAO), con información de Auke Slotegraaf y aportes de Themba Matomela, Thembela Mantungwa y Mdumiseni Nxumalo"

# id: (nombre, lugar, continente, autores, licencia)
CULTURAS = {
    "aztec": ("Mexica", "Centro de México", "América", "Enrique Gómez Candelario", GPL2),
    "maya": ("Maya", "Sureste de México y Centroamérica", "América", "Eduardo Rodas-Quito y Javier Mejuto, Universidad Nacional Autónoma de Honduras", BY_NC_SA),
    "seri": ("Seri (comca’ac)", "Costa de Sonora, México", "América", "Raúl Pérez-Enríquez", BY_SA4),
    "tikuna": ("Tikuna", "Alto Amazonas", "América", "Priscila Faulhaber, con Fernando Vieira, Walmir Thomazi Cardoso y Youssif Ghantous Filho", BY_SA4),
    "tukano": ("Tukano", "Noroeste de la Amazonia", "América", "Walmir Thomazi Cardoso, con Antonio Gumercindo Taques dos Santos y Youssif Ghantous Filho", BY_SA4),
    "tupi": ("Tupí", "Brasil", "América", "Paulo Marcelo Pontes", GPL2),
    "northern_andes": ("Andes del norte", "Imbabura, Ecuador", "América", "Clan Quinatoa; Andrés Alejandro Ayala Quinatoa y Servio Jr. Paladines", GPL2),
    "navajo": ("Navajo", "Suroeste de Estados Unidos", "América", "Karrie Berglund, Digitalis Education Solutions", GPL2),
    "potawatomi": ("Potawatomi", "Grandes Lagos, Norteamérica", "América", "Proyecto Neshnabé Nengosêk Kenomagéwen: Blaire Morseau, Aaron Martin, Michael Zimmerman Jr., Bmejwen Kyle Malott, DeJonay Morseau y John Foerch", BY_SA4),
    "inuit": ("Inuit", "Ártico de Norteamérica", "América", "Karrie Berglund, Digitalis Education Solutions", GPL2),
    "chinese": ("China", "China", "Asia", "Karrie Berglund y Sun Shuwei", BY_SA4),
    "japanese": ("Japonesa", "Japón", "Asia", "Alexander Wolf y Lyu Haocheng", BY_SA4),
    "korean": ("Coreana", "Corea", "Asia", "Jeong Tae-Min y Lyu Haocheng", GPL2),
    "mongolian": ("Mongola", "Mongolia", "Asia", "Anthony Lagain y Batiste Rousseau", BY_SA4),
    "tibetan": ("Tibetana", "Tíbet", "Asia", "Georg Zotti y Lyu Haocheng", ("CC BY-SA, sin versión indicada", None)),
    "indian": ("India", "India", "Asia", "Tanmoy Saha y la comunidad sanskrit-coders, en especial Vishvas Vasuki", BY_SA4),
    "russian_siberian": ("Siberiana", "Siberia", "Asia", "Alexander Wolf", BY_SA4),
    "babylonian_mulapin": ("Babilónica (MUL.APIN)", "Mesopotamia", "Asia", "Susanne M. Hoffmann", BY_ND),
    "arabic_al-sufi": ("Árabe (al-Sufi)", "Mundo islámico medieval", "Asia", "Khalid Al-Ajaji", BY_ND),
    "modern": ("Occidental", "Unión Astronómica Internacional", "Europa", "Equipo de Stellarium", BY_SA4),
    "norse_edda": ("Nórdica (Edda)", "Escandinavia e Islandia", "Europa", "Jakob Eyermann, con Susanne M. Hoffmann y Sophie Marshall; varias figuras son de Jonas Persson", BY4),
    "sami": ("Sami", "Norte de Escandinavia", "Europa", "Jonas Persson", BY_SA4),
    "belarusian": ("Bielorrusa", "Bielorrusia", "Europa", "Alexander Wolf y Johan Meuris, a partir de Tsimafei Avilin", BY_SA4),
    "romanian": ("Rumana", "Rumania", "Europa", "Mircea Lite, Radu Lodina y Ovidiu Ignat, Planetario de Baia Mare", BY_SA3),
    "macedonian": ("Macedonia", "Macedonia del Norte", "Europa", "Vancho Stojkoski y Gjore Cenev", GPL2),
    "sardinian": ("Sarda", "Cerdeña", "Europa", "Giuseppe Putzolu, con investigación de Tonino Bussu y Marco Puddu", GPL2),
    "maori": ("Maorí", "Nueva Zelanda", "Oceanía", "Dan Smale", BY_SA4),
    "boorong": ("Boorong", "Victoria, Australia", "Oceanía", "John Morieson y Alex Cherney", BY_SA4),
    "hawaiian_starlines": ("Hawaiana", "Hawái", "Oceanía", "Nainoa Thompson, a partir de Mau Piailug; Darren Kamalu, Christopher Blake y alumnos de Kamehameha Schools Kapalama", BY_SA4),
    "samoan": ("Samoana", "Samoa", "Oceanía", "Jake Fitisemanu", BY_SA4),
    "tongan": ("Tongana", "Tonga", "Oceanía", "Dan Smale", BY_SA4),
    "ruanui_sky_tahiti_and_society_islands": ("Tahitiana (Ruanui)", "Tahití e islas de la Sociedad", "Oceanía", "Christine Briant, Libor Prokop, Regis Plichart y Thibaud Guillaud-Saumur, con Fa'afaite i te Ao Ma'ohi y Te Fare Hiroà no Vavau", BY_SA4),
    "anutan": ("Anutana", "Isla Anuta, Islas Salomón", "Oceanía", "Dan Smale", BY_SA4),
    "vanuatu_netwar": ("Netwar", "Isla Tanna, Vanuatu", "Oceanía", "Dominik M. Ramík, con mayores de la isla Tanna", BY_SA4),
    "zulu": ("Zulú", "Sudáfrica", "África", SAAO, BY_ND),
    "xhosa": ("Xhosa", "Sudáfrica", "África", SAAO, BY_ND),
    "khoi-san": ("Khoi y san", "Sur de África", "África", SAAO, BY_ND),
    "huave": ("Huave (ikoots)", "San Mateo del Mar, Oaxaca, México", "América", "Alessandro Lupo, con la gente de San Mateo del Mar", None),
    "kumiai": ("Kumiai", "Baja California y California", "América", "Michael Connolly", None),
    "raramuri": ("Rarámuri", "Sierra de Chihuahua, México", "América", "Carl Lumholtz", None),
    "tepehuana": ("Tepehuana", "Chihuahua y Durango, México", "América", "Carl Lumholtz", None),
    "mixteca": ("Mixteca", "San Pedro Yosotato, Oaxaca, México", "América", "Esther Katz, con la gente de San Pedro Yosotato", None),
}
MEXICO = ["aztec", "maya", "seri", "huave", "kumiai", "raramuri", "tepehuana", "mixteca"]
VECINAS_DE_CHINA = ("chinese", "japanese", "korean")

# Para las que no traen territorio: [longitud, latitud] y de dónde sale el punto
PUNTOS = {
    "navajo": ([-109.05, 35.68], "Window Rock, Arizona, sede del gobierno navajo"),
    "inuit": ([-81.8, 69.38], "Igloolik, Nunavut, donde John MacDonald recogió The Arctic Sky"),
    "hawaiian_starlines": ([-157.86, 21.33], "Kamehameha Schools Kapalama, Honolulu, donde se armó"),
    "huave": ([-94.98, 16.21], "San Mateo del Mar, lugar del trabajo de campo de Lupo"),
    "kumiai": ([-116.25, 32.54], "El Vallecito, sitio arqueológico kumiai citado en el artículo"),
    "raramuri": ([-107.07, 26.82], "Guachochi, que Lumholtz nombra al hablar de las estrellas"),
    "tepehuana": ([-106.97, 26.1], "Guadalupe y Calvo, desde donde salió Lumholtz en el capítulo XXIII"),
    "mixteca": ([-97.77, 17.01], "Santiago Nuyoó (GeoNames), cabecera del municipio al que pertenece San Pedro Yosotato, donde Katz hizo su trabajo de campo"),
}
CUANDO = {
    "aztec": "Códices y Primeros Memoriales de fray Bernardino de Sahagún, siglo XVI.",
    "maya": "Códice de París, murales de Bonampak y relatos recogidos por etnógrafos.",
    "seri": "Tradición oral recogida por Arturo Morales Blanco en Bajo el cielo Comca’ac.",
}
AVISOS = {
    "maya": "Los especialistas no se ponen de acuerdo sobre dónde iban varias de estas figuras. Esta es la propuesta de Rodas-Quito y Mejuto.",
    "aztec": "La interpretación de algunas de estas figuras sigue en discusión.",
    "potawatomi": "Saber tradicional del pueblo potawatomi, con etiquetas TK: de temporada, no comercial, creativa y voz de la comunidad. Se comparte con respeto y sin fines de lucro.",
}
# Notas propias, con su fuente: van aparte del texto de Stellarium.
NOTAS = {
    "maya": "Nota de este proyecto: en 2018 el INAH confirmó que el códice Grolier es auténtico. Hoy se llama Códice Maya de México (comunicado del INAH, en el semanario Zeta, 31 de agosto de 2018).",
}
# Introducciones reescritas en español más claro, con lo mismo que dice la fuente.
INTRODUCCIONES = {
    "maya": "Los mayas formaron una de las civilizaciones más avanzadas de América antes de la llegada de los europeos. Su escritura les permitió guardar y usar lo que sabían: cómo hacer un ritual, qué hechos políticos y sagrados de los gobernantes contar a la gente. Lo esculpieron en monumentos y estelas.\n\nGracias a esos registros y al trabajo de muchos investigadores podemos asomarnos a su cosmovisión y a cómo pensaban que nació el cosmos.\n\nTambién lo escribieron en libros, los códices. El de Dresde da las fechas de cada fase de Venus y una tabla de eclipses de Luna y de Sol. Se cree que el de París describe algunas de sus constelaciones. El de Madrid relaciona la astronomía con la agricultura. Del códice Grolier se pensaba que era una versión abreviada del de Dresde, y algunos estudiosos no lo aceptaban como original.",
}
# Las cuatro que sus fuentes ubican por estrellas concretas. Las demás van punteadas.
MAYA_FIRMES = {"Aak", "Oxib' Xk'ub'", "kitamob", "Siina'an"}


def seccion(md, *titulos):
    m = re.search(r"^## (?:%s)\s*\n(.*?)(?=^## |\Z)" % "|".join(titulos), md, re.S | re.M)
    return m[1].strip() if m else ""


def plano(s):
    s = re.sub(r"[*_`\[\]]", "", s)
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn").strip()


def junto(t):
    return re.sub(r"\s+", " ", re.sub(r"</?notr>", "", t)).strip()


def texto_plano(md):
    """Markdown o HTML de Stellarium -> párrafos de texto. Quita imágenes, etiquetas y marcas de énfasis."""
    t = re.sub(r"<notr>|</notr>", "", md)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t)
    t = re.sub(r"<img[^>]*>", "", t, flags=re.I)
    t = re.sub(r"<br\s*/?>|</p>|</tr>|</li>", "\n", t, flags=re.I)
    t = re.sub(r"</td>\s*<td[^>]*>", " ", t, flags=re.I)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"\[#(\d+)\]", r"[\1]", t)  # la cita queda con el número de la lista de referencias
    t = re.sub(r"(?<![\w*])[*_]{1,2}([^*_\n]+?)[*_]{1,2}(?![\w*])", r"\1", t)
    renglones = []
    for r in t.split("\n"):
        r = r.strip()
        if re.fullmatch(r"\|?[\s:|-]+\|?", r) and "-" in r:
            continue
        if r.startswith("|"):
            r = " · ".join(x.strip() for x in r.strip("|").split("|") if x.strip())
        r = re.sub(r"^#+\s*", "", r)
        renglones.append(r)
    t = "\n".join(renglones)
    return re.sub(r"\n{3,}", "\n\n", html.unescape(t)).strip()


def subsecciones(md):
    """[(título plano, título tal cual, cuerpo)] de cada encabezado de nivel 3 a 6."""
    salida = []
    for m in re.finditer(r"^(#{3,6})\s+(.+?)\s*$", md, re.M):
        sig = re.search(r"^#{1,%d}\s" % len(m[1]), md[m.end():], re.M)
        salida.append((plano(m[2]), m[2].strip(), md[m.end(): m.end() + sig.start() if sig else len(md)].strip()))
    return salida


def sin_anuncio(texto):
    """Quita el último párrafo si solo anuncia lo que sigue en la fuente («A continuación se describen…:»); aquí no sigue nada."""
    partes = texto.split("\n\n")
    while len(partes) > 1 and partes[-1].rstrip().endswith(":"):
        partes.pop()
    return "\n\n".join(partes)


def historia(md, titulo_cultura, constelacion, por_nota, por_texto):
    """Texto de la constelación en description.md, y su traducción de Stellarium si la hay. None si la fuente no trae."""
    cn = constelacion["common_name"]
    nombres = [plano(x) for x in (cn.get("english", ""), cn.get("native", "")) if x]
    for t, titulo, cuerpo in subsecciones(md):
        if cuerpo and any(t == n or t.startswith(n + " ") or t.startswith(n + "(") for n in nombres):
            es = por_nota.get((titulo_cultura, titulo)) or por_texto.get(junto(cuerpo))
            if not es:
                bloques = [b for b in re.split(r"\n\s*\n", cuerpo) if b.strip()]
                if bloques and all(junto(b) in por_texto for b in bloques):
                    es = "\n\n".join(por_texto[junto(b)] for b in bloques)
            texto = sin_anuncio(texto_plano(es or cuerpo))
            return {"texto": texto, "idioma": "es" if es else "en"} if texto else None
    return None


def redondear(x):
    return [redondear(i) for i in x] if isinstance(x, list) else round(x, 3)


def main(ent, sal):
    sc = ent / "stellarium/skycultures"
    traduccion = {}
    for (contexto, original), es in leer_po(ent / "stellarium/po/stellarium-skycultures/es.po").items():
        if contexto != "abbreviation" and (contexto == "" or original not in traduccion):
            traduccion[original] = es
    por_nota, por_texto = {}, {}
    for nota, original, es in leer_po_comentado(ent / "stellarium/po/stellarium-skycultures-descriptions/es.po"):
        m = re.match(r"Description of (.+?) constellation (.+)$", nota)
        if m:
            por_nota[(m[1], m[2])] = es
        por_texto[junto(original)] = es
    correcciones = json.load(open(AQUI / "correcciones_es.json", encoding="utf8"))
    # Textos que Stellarium no trae en español, traducidos para este proyecto (nunca los de las culturas CC BY-ND).
    traducciones = json.load(open(AQUI / "traducciones_es.json", encoding="utf8"))
    # Se escribe en una carpeta aparte y al final se pasa archivo por archivo: la carpeta de salida nunca queda vacía,
    # así el servidor de desarrollo que la está sirviendo no se cae a medio camino.
    destino_final = sal
    sal = sal.parent / f".{sal.name}.nuevo"
    if sal.exists():
        shutil.rmtree(sal)
    sal.mkdir(parents=True)
    indice, total, sin_traduccion = [], 0, []

    for id_, (nombre, lugar, continente, autores, licencia) in CULTURAS.items():
        ficha = {"id": id_, "nombre": nombre, "lugar": lugar, "continente": continente, "mexico": id_ in MEXICO, "autores": autores}
        if id_ in CUANDO:
            ficha["cuando"] = CUANDO[id_]
        if id_ in AVISOS:
            ficha["aviso"] = AVISOS[id_]
        if id_ in NOTAS:
            ficha["nota"] = NOTAS[id_]
        if id_ in PUNTOS:
            ficha["punto"] = {"lugar": PUNTOS[id_][0], "fuente": PUNTOS[id_][1]}

        if licencia is None:  # hecha por nosotros
            propia = json.load(open(AQUI.parent / f"datos/propias/{id_}.json", encoding="utf8"))
            constelaciones = propia.pop("constellations")
            ficha.update({k: propia[k] for k in ("fuente", "cuando", "nota", "sin_lugar") if k in propia})
            ficha["licencia"] = {"nombre": propia["licencia"], "modificable": True}
            for c in constelaciones:
                if isinstance(c.get("historia"), str):
                    c["historia"] = {"texto": c["historia"], "idioma": "es"}
            ficha["constelaciones"] = constelaciones
        else:
            md = (sc / id_ / "description.md").read_text(encoding="utf8")
            original = json.load(open(sc / id_ / "index.json", encoding="utf8"))
            constelaciones = original["constellations"]
            ficha["fuente"] = f"Stellarium, skycultures/{id_}, commit {COMMIT[:7]}. https://github.com/Stellarium/stellarium/tree/{COMMIT}/skycultures/{id_}"
            ficha["licencia"] = {"nombre": licencia[0], "url": licencia[1], "modificable": licencia is not BY_ND}
            if licencia is BY_ND:
                destino = sal / "nd" / id_
                destino.mkdir(parents=True)
                for archivo in ("index.json", "description.md", "territory.geojson"):
                    if (sc / id_ / archivo).exists():
                        shutil.copyfile(sc / id_ / archivo, destino / archivo)
                ficha["original"] = f"nd/{id_}"
            else:
                propias, comunes = correcciones.get(id_, {}), correcciones["china y vecinas"] if id_ in VECINAS_DE_CHINA else {}
                salida, titulo = [], re.match(r"#\s*(.+)", md)[1].strip()
                for c in constelaciones:
                    n = {"id": c["id"], "lines": c["lines"], "common_name": c["common_name"]}
                    ingles = c["common_name"].get("english", "")
                    es = propias.get(ingles, comunes.get(ingles, traduccion.get(ingles)))
                    if es is None and ingles:
                        sin_traduccion.append((id_, ingles))
                    if es:
                        n["es"] = es[0].upper() + es[1:]
                    if id_ == "maya" and c["common_name"].get("native") not in MAYA_FIRMES:
                        n["debate"] = True
                    if not ingles and not c["common_name"].get("native"):
                        n["orientacion"] = True
                    h = historia(md, titulo, c, por_nota, por_texto)
                    if h and h["idioma"] != "es" and c["id"] in traducciones.get(id_, {}):
                        h = {"texto": traducciones[id_][c["id"]], "idioma": "es", "traduccion": "propia"}
                    if h:
                        n["historia"] = h
                    salida.append(n)
                ficha["cambios"] = "Se quitaron las ilustraciones y se agregaron los nombres en español (traducción de Stellarium, revisada)."
                ficha["constelaciones"] = salida
                ficha["referencias"] = html.unescape(seccion(md, "References"))
                intro = seccion(md, "Introduction")
                es = por_texto.get(junto(intro)) if intro else None
                if id_ in INTRODUCCIONES:
                    ficha["introduccion"] = {"texto": INTRODUCCIONES[id_], "idioma": "es"}
                    ficha["cambios"] += " La introducción se reescribió en español más claro."
                elif intro and not es and "introduccion" in traducciones.get(id_, {}):
                    ficha["introduccion"] = {"texto": traducciones[id_]["introduccion"], "idioma": "es", "traduccion": "propia"}
                elif intro:
                    ficha["introduccion"] = {"texto": texto_plano(es or intro), "idioma": "es" if es else "en"}
                if id_ in traducciones:
                    ficha["cambios"] += " Los textos que Stellarium no traía en español los tradujo este proyecto."
                if (sc / id_ / "territory.geojson").exists():
                    t = json.load(open(sc / id_ / "territory.geojson", encoding="utf8"))
                    ficha["territorio"] = [
                        {"desde": (f.get("properties") or {}).get("beginTime"), "hasta": (f.get("properties") or {}).get("endTime"),
                         "tipo": f["geometry"]["type"], "coordenadas": redondear(f["geometry"]["coordinates"])}
                        for f in t["features"]
                    ]
        total += len(constelaciones)
        (sal / f"{id_}.json").write_text(json.dumps(ficha, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        # El índice lleva lo que muestra la tarjeta de abajo, para que aparezca sin esperar a la cultura completa.
        indice.append({k: ficha[k] for k in ("id", "nombre", "lugar", "continente", "mexico", "autores", "fuente", "licencia", "cuando", "aviso") if k in ficha} | {"constelaciones": len(constelaciones)})

    (sal / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1), encoding="utf8")
    print(len(indice), "culturas,", total, "constelaciones; sin traducción:", sin_traduccion)
    reemplazar(sal, destino_final)


def reemplazar(nueva, destino):
    """Pasa cada archivo de `nueva` a `destino` con os.replace (no deja archivos a medias) y quita los que ya no van."""
    nuevos = {p.relative_to(nueva) for p in nueva.rglob("*") if p.is_file()}
    for r in sorted(nuevos):
        (destino / r).parent.mkdir(parents=True, exist_ok=True)
        os.replace(nueva / r, destino / r)
    if destino.exists():
        for p in sorted(destino.rglob("*"), reverse=True):
            if p.is_file() and p.relative_to(destino) not in nuevos:
                p.unlink()
            elif p.is_dir() and not any(p.iterdir()):
                p.rmdir()
    shutil.rmtree(nueva)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
