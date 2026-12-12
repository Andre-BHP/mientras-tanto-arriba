"""Escribe las cinco culturas propias en datos/propias/, con el mismo formato que Stellarium.

Uso: python escribir_propias.py CARPETA_DE_FUENTES
Aquí se escriben las estrellas con su letra (por ejemplo «ε Ori») y el script busca su número Hipparcos.

Campos que Stellarium no tiene:
  zona     lista de estrellas cuya región se ilumina sin trazar líneas, porque la fuente no da líneas
  es       traducción al español
  nota     lo que la fuente dice, duda o no dice
"""
import json
import sys
from pathlib import Path

ENT = Path(sys.argv[1])
SAL = Path(__file__).parent.parent / "datos/propias"

# Estrellas cuyo nombre no está en el índice o que conviene fijar a mano
FIJAS = {
    "M42": "DSO:M42", "M44": "DSO:M44", "21 LMi": 49593, "38 Lyn": 45688, "α Lyn": 45860, "23 UMa": 46733,
    "θ Ori": 26220, "δ Tau": 20455, "θ Tau": 20894, "ζ Sco": 82729, "β Sco": 78820,
}
PLEYADES = [17702, 17847, 17499, 17573, 17608, 17531]  # Alcíone, Atlas, Electra, Maya, Mérope, Taígeta

nombres = json.load(open(ENT / "fuentes/starnames.json", encoding="utf8"))
magnitud = {f["id"]: f["properties"]["mag"] for f in json.load(open(ENT / "d3c/stars.8.json", encoding="utf8"))["features"]}
indice = {}
for hip, v in nombres.items():
    letra = v.get("bayer", "").rstrip("123456789")
    if letra and v.get("c") and int(hip) in magnitud:
        clave = f"{letra} {v['c']}"
        if clave not in indice or magnitud[int(hip)] < magnitud[indice[clave]]:
            indice[clave] = int(hip)


def e(texto, const=None):
    """«α γ δ», «Tau» -> números Hipparcos."""
    salida = []
    for t in texto.split(","):
        t = t.strip()
        if const and " " not in t and not t.startswith("M4"):
            t = f"{t} {const}"
        salida.append(FIJAS.get(t) or indice[t])
    return salida


def solas(lista):
    return [[x] for x in lista]


moderna = {c["id"].split()[-1]: c for c in json.load(open(ENT / "stellarium/skycultures/modern/index.json", encoding="utf8"))["constellations"]}


def zona(*siglas):
    """Estrellas de la figura occidental: solo marcan qué parte del firmamento se ilumina."""
    return sorted({h for s in siglas for linea in moderna[s]["lines"] for h in linea if isinstance(h, int)})


def con(id_, nativo, es, lineas, zona_=None, nota=None):
    d = {"id": id_, "lines": lineas, "common_name": {}}
    if nativo:
        d["common_name"]["native"] = nativo
    d["es"] = es
    if zona_:
        d["zona"] = zona_
    if nota:
        d["nota"] = nota
    return d


LUPO = (
    "Alessandro Lupo, «Conoscenze astronomiche e concezioni cosmologiche dei Huave di San Mateo del Mar (Oaxaca, Messico)», "
    "p. 280 y figura 3, p. 282. https://rosa.uniroma1.it/rosa03/uomo/article/download/15958/15356/30935"
)
huave = {
    "id": "huave",
    "region": "Central America",
    "classification": ["ethnographic"],
    "fuente": LUPO,
    "cuando": "Trabajo de campo de 1979 y 1980 en San Mateo del Mar, Oaxaca.",
    "licencia": "Datos con su cita. El artículo tiene derechos y no se incluye.",
    "nota": "Las estrellas salen de la lista de la página 280 y los trazos, de la figura 3. Cuando el dibujo pasa por una estrella que la lista no nombra, el trazo sigue de largo.",
    "sin_lugar": {
        "texto": "De estas nueve, Lupo recogió el nombre pero ya nadie supo decirle dónde estaban.",
        "lista": [
            {"native": "areh okas", "es": "Tres estrellas"}, {"native": "col", "es": "Garza"}, {"native": "kwak", "es": "Araña"},
            {"native": "lïw", "es": "Jaguar"}, {"native": "neoel", "es": "Muñeca"}, {"native": "omal wakïš", "es": "Cabeza de toro"},
            {"native": "pišaw", "es": "Pato"}, {"native": "wïil", "es": "Zorra"}, {"native": "čïplïw", "es": "Tarántula"},
        ],
    },
    "constellations": [
        con("CON huave 01", "šikip", "Las Pléyades", solas(PLEYADES)),
        con("CON huave 02", "mahcoy", "Pelícano", [e("α,θ,γ,δ,ε", "Tau")]),
        con("CON huave 03", "roob", "Instrumento sagrado o candelabro", [e("δ,η,ζ", "Ori"), e("δ,ε,ζ", "Ori"), e("ζ,θ,M42", "Ori")],
            nota="En la figura, la hilera de la nebulosa cuelga del trazo entre η y ζ."),
        con("CON huave 04", "miwïil roob", "Cola de roob", solas(e("α CMa"))),
        con("CON huave 05", "mankwerna", "Yunta de bueyes", [e("α,β", "Gem")]),
        con("CON huave 06", "kïnč", "Cangrejo", [e("ζ,η,σ,δ,ε", "Hya"), e("ρ Hya")]),
        con("CON huave 07", "pilaw", "Cangrejo", [e("γ,M44,δ", "Cnc")], nota="La fuente la marca como dudosa."),
        con("CON huave 08", "nepep", "Tirador, cazador", [e("α,η,γ,ζ,μ,ε,η", "Leo")]),
        con("CON huave 09", "markesand", "Marquesina, adorno sagrado", [e("β,δ,γ,ε,β", "Crv")]),
        con("CON huave 10", "napïp", "Escorpión", [e("ν,β,δ,π,ρ", "Sco"), e("δ,σ,α,τ,ε,μ,ζ,η,θ,ι,κ,λ", "Sco")]),
        con("CON huave 11", "šikwïw", "Venado", [e("ζ,φ,λ,δ,ε,ζ", "Sgr")]),
        con("CON huave 12", "krus okas", "Cruz de estrellas", [e("α,γ", "Cru"), e("β,δ", "Cru")]),
        con("CON huave 13", "krus nimeeč", "Cruz del diablo", [e("δ Vel,β Car"), e("ε,ι", "Car")]),
        con("CON huave 14", "eskalera", "Escalera", [e("α,β", "Cen")]),
        con("CON huave 15", "ndïik", "Serpiente", [e("δ,γ,β,α,η,γ", "Cas"), e("δ Cas,η Per,γ Per,α Per,δ Per,ν Per,ε Per,ξ Per,ζ Per")],
            nota="La lista no dice de qué constelación son α γ δ ε ζ η ν ξ. La figura 3 muestra que son de Perseo."),
        con("CON huave 16", "krus okas am kalïy", "Cruz de estrellas del norte", [e("α,γ", "UMi"), e("β,η", "UMi")]),
        con("CON huave 17", "pilmïik", "Caballito de mar", [e("ο UMa,23 UMa,υ UMa,θ UMa,ι UMa,38 Lyn,21 LMi,α Lyn,38 Lyn"), e("κ UMa")]),
    ],
}

# (nombre, traducción, constelaciones occidentales)
KUMIAI = [
    ("Kwechnyay", "Cazador", ["Ori"], "La fuente solo dice «parte de Orión»."),
    ("Hachaa", "Seis niñas que ríen", PLEYADES, None),
    ("Hawitai", "Culebra de agua", ["Lyr"], None),
    ("Akewli", "Perseguidor", ["Ori"], "La fuente solo dice «parte de Orión»."),
    ("Hechkullk", "Lobo", ["Aur", "Tau"], None),
    ("Shallymat", "Brazo", "α,β,γ,δ,ε,ζ,η", None),
    ("Shally", "Mano", ["Leo"], None),
    ("Pehkay", "Siete", ["Cyg"], None),
    ("Llykuushirra", "Culebra corredora", ["Cas"], None),
    ("Menniih", "Tarántula", ["CMa", "CMi"], None),
    ("Namuuly", "Oso", ["Gem"], None),
    ("'Ehwii", "Víbora de cascabel", ["Dra"], None),
    ("Shuluk", "Rayo", ["Sco"], None),
    ("Hetepaa", "Coyote", ["Boo"], None),
    ("Shaaii", "Zopilote", ["Vir"], None),
    ("'Ahaak", "Cuervo", ["Aql"], None),
    ("Emuu", "Borrego cimarrón", "δ,ε,ζ", None),
    ("Awi yuk", "Culebra topera", ["Crv", "Hya"], None),
    ("Nyemii", "Gato montés", ["PsA"], None),
]
kumiai = {
    "id": "kumiai",
    "region": "Northern America",
    "classification": ["ethnographic"],
    "fuente": "Michael Connolly, Maay Uuyow: Kumeyaay Cosmology, Shuluk, 2016, p. 43, citado en Wikipedia, «Kumeyaay astronomy».",
    "cuando": "Libro de 2016, de un autor kumiai.",
    "licencia": "CC BY-SA 4.0 (lista tomada de Wikipedia)",
    "nota": "La fuente solo dice a qué constelación occidental equivale cada una. Por eso se ilumina la zona y no se traza ninguna línea.",
    "constellations": [],
}
for i, (nat, es, donde, nota) in enumerate(KUMIAI, 1):
    estrellas = e(donde, "Ori" if nat == "Emuu" else "UMa") if isinstance(donde, str) else donde if isinstance(donde[0], int) else zona(*donde)
    kumiai["constellations"].append(con(f"CON kumiai {i:02d}", nat, es, [], estrellas, nota))

LUMHOLTZ = "Carl Lumholtz, Unknown Mexico, vol. 1, 1902. Dominio público, Proyecto Gutenberg 16426."
raramuri = {
    "id": "raramuri",
    "region": "Northern America",
    "classification": ["ethnographic"],
    "fuente": LUMHOLTZ + " Apartado «Star Legend».",
    "cuando": "Viajes de Lumholtz en la década de 1890, publicados en 1902.",
    "licencia": "Dominio público",
    "nota": "El relato no da nombres en rarámuri.",
    "constellations": [
        dict(con("CON raramuri 01", None, "Las tres mujeres", [e("δ,ε,ζ", "Ori")],
                 nota="La línea une a las tres porque el relato dice que subían tomadas de la mano."),
             historia="Tres mujeres huyeron de un hombre y subieron al firmamento tomadas de la mano. Él les disparó flechas y las dejó clavadas ahí: son las tres estrellas del cinturón de Orión. El hombre se quedó en la tierra y se volvió coyote."),
    ],
}
tepehuana = {
    "id": "tepehuana",
    "region": "Northern America",
    "classification": ["ethnographic"],
    "fuente": LUMHOLTZ + " Capítulo XXIII.",
    "cuando": "Viajes de Lumholtz en la década de 1890, publicados en 1902.",
    "licencia": "Dominio público",
    "nota": "El relato no da nombres en tepehuano.",
    "constellations": [
        dict(con("CON tepehuana 01", None, "Las mujeres", solas(PLEYADES)),
             historia="Vivían con un hombre que les llevaba comida. Un día no halló nada, se sacó sangre de la pierna y les dijo que era de venado. Cuando lo descubrieron, se enojaron y subieron al firmamento. Él quiso alcanzarlas trepando por sus fajas amarradas; la mayor pidió que lo soltaran, y se volvió coyote."),
        dict(con("CON tepehuana 02", None, "Los tres venados", solas(e("δ,ε,ζ", "Ori"))),
             historia="Lumholtz solo anotó esto: las tres estrellas del cinturón de Orión son venados."),
    ],
}

KATZ = "Esther Katz, «Astros, tiempo y ciclo de vida entre los mixtecos, Oaxaca, México», Revista Anthropológicas, año 21, 28(1): 105-133, 2017."
mixteca = {
    "id": "mixteca",
    "region": "Northern America",
    "classification": ["ethnographic"],
    "fuente": KATZ + " Apartado «Las Pléyades (yukuu)», pp. 118-119. https://periodicos.ufpe.br/revistas/revistaanthropologicas/article/view/24006",
    "cuando": "Trabajo de campo de Katz en San Pedro Yosotato, sobre todo en 1983-1985 y 1995; publicado en 2017.",
    "licencia": "Datos con su cita. El artículo tiene derechos y no se incluye.",
    "nota": "Es la única figura con estrellas identificadas en el artículo. Katz también anota el nombre de Venus, tiuun kà’nú, «la estrella grande»; Venus es un planeta y la página lo dibuja aparte.",
    "constellations": [
        dict(con("CON mixteca 01", "yukuu", "Montón de estrellas", [], PLEYADES,
                 nota="La fuente no da líneas: se ilumina el cúmulo."),
             historia="En San Pedro Yosotato llaman a las Pléyades yukuu, que traducen como «montón de estrellas»; en español les dicen «las siete cabrillas». Dicen que la temporada de lluvias empieza cuando las Pléyades desaparecen del cielo al anochecer."),
    ],
}

SAL.mkdir(parents=True, exist_ok=True)
for c in (huave, kumiai, raramuri, tepehuana, mixteca):
    (SAL / f"{c['id']}.json").write_text(json.dumps(c, ensure_ascii=False, indent=1), encoding="utf8")
    print(c["id"], len(c["constellations"]))
