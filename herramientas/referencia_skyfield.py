"""Escribe pruebas/skyfield.json: lo que dice Skyfield para 12 estrellas, el Sol, la Luna y 5 planetas en 7 momentos.

Uso: python referencia_skyfield.py CARPETA_DE_FUENTES     (necesita skyfield)
Solo sirve para comprobar; la página no usa Skyfield. Las horas pasan a UTC con la base de zonas de Python.
Las estrellas salen directo de Hipparcos, con su movimiento propio, no del catálogo que usa la página. Sin refracción.
Efemérides DE440s del JPL (1849 a 2150).
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from skyfield.api import Star, load, load_file, wgs84

ENT = Path(sys.argv[1])
MOMENTOS = [
    ("Guadalajara, sin horario de verano (después de 2022)", "America/Mexico_City", (2026, 7, 14, 21, 0), 20.6767, -103.3475),
    ("Ciudad de México, con horario de verano (antes de 2022)", "America/Mexico_City", (2015, 7, 14, 21, 0), 19.4326, -99.1332),
    ("Sídney, hemisferio sur", "Australia/Sydney", (2000, 1, 1, 3, 30), -33.8688, 151.2093),
    ("Quito, ecuador", "America/Guayaquil", (1999, 8, 11, 19, 15), -0.1807, -78.4678),
    ("Ciudad de México en 1950", "America/Mexico_City", (1950, 3, 21, 5, 0), 19.4326, -99.1332),
    ("Ciudad de México en 1900", "America/Mexico_City", (1900, 6, 1, 22, 0), 19.4326, -99.1332),
    ("Santiago de Chile en 2100", "America/Santiago", (2100, 8, 15, 23, 0), -33.4489, -70.6693),
]
NOMBRES = {32349: "Sirio", 30438: "Canopo", 69673: "Arturo", 91262: "Vega", 24608: "Capela", 24436: "Rigel", 27989: "Betelgeuse",
           7588: "Achernar", 11767: "Polar", 71683: "Alfa Centauri", 104214: "61 Cygni", 108870: "Épsilon Indi"}
CUERPOS = {"Sol": "sun", "Luna": "moon", "mercurio": "mercury", "venus": "venus", "marte": "mars barycenter", "jupiter": "jupiter barycenter", "saturno": "saturn barycenter"}

estrellas = []
for linea in open(ENT / "fuentes/hip_prueba.tsv", encoding="utf8"):
    p = linea.split("\t")
    if p[0].strip().isdigit():
        ra, dec, pmra, pmde, plx = map(float, p[1:6])
        estrellas.append((int(p[0]), Star(ra_hours=ra / 15, dec_degrees=dec, ra_mas_per_year=pmra, dec_mas_per_year=pmde, parallax_mas=plx, epoch=2448349.0625)))
efemerides = load_file(str(ENT / "de/de440s.bsp"))
ts = load.timescale(builtin=True)
salida = []
for nombre, zona, fecha, lat, lon in MOMENTOS:
    local = datetime(*fecha, tzinfo=ZoneInfo(zona))
    # UTC nació en 1972. Antes, los relojes seguían el tiempo universal (UT1); si se le da UTC, Skyfield corre la hora 13 s.
    # Después de 2050 nadie sabe cuántos segundos intercalares habrá: se supone que el reloj sigue al tiempo universal, como la página.
    u = local.astimezone(timezone.utc)
    instante = ts.from_datetime(local) if 1972 <= local.year <= 2050 else ts.ut1(u.year, u.month, u.day, u.hour, u.minute, u.second)
    lugar = (efemerides["earth"] + wgs84.latlon(lat, lon)).at(instante)

    def mirar(objeto):
        alt, az, _ = lugar.observe(objeto).apparent().altaz()
        return {"altura": round(alt.degrees, 5), "acimut": round(az.degrees, 5)}

    salida.append({
        "nombre": nombre, "zona": zona, "fecha": fecha, "latitud": lat, "longitud": lon, "utc": int(local.timestamp() * 1000),
        "estrellas": [{"hip": h, "nombre": NOMBRES[h], **mirar(s)} for h, s in estrellas],
        "astros": [{"nombre": n, **mirar(efemerides[c])} for n, c in CUERPOS.items()],
    })
    print(nombre, local.isoformat())
destino = Path(__file__).parent.parent / "pruebas/skyfield.json"
destino.write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding="utf8")
