#!/usr/bin/env python3
"""Fabrique un profil « Atelier Printland » embarqué, depuis un vrai projet Bambu Studio.

    python3 scripts/make-workshop-profile.py <source.3mf> <id> <label> <largeur> <hauteur> <bedSize>

Exemple :
    python3 scripts/make-workshop-profile.py \
        ~/Documents/Printland_Business/0196+Espeon+SPLIT-plateau1-PLA-P1S.gcode.3mf \
        p1s P1S 256 256 256

Le fichier source doit être un projet **enregistré par Bambu Studio** (un `.gcode.3mf`
exporté après découpe convient : il contient `Metadata/project_settings.config`). On reprend
tout son `project_settings.config` — donc la machine, le plateau, les réglages filament
réellement utilisés à l'atelier — et on **surcharge uniquement** ce qui relève de la
lithophanie, en le nommant pour que ça se voie dans le slicer :

  layer_height          0.12 mm      (les guides de l'amont recommandent 0.1–0.12)
  sparse_infill_density 100 %        (une lithophanie est pleine : c'est la lumière qui passe)
  enable_support        0
  brim_type             no_brim
  print_settings_id     0.12mm Litho Printland @BBL <machine>

Sortie : src/data/workshop/<id>.json (objet `config` = le project_settings.config complet).

⚠️ Le nom de filament embarqué est celui du projet source : ne PAS le renommer sans changer
les valeurs, un profil dont le nom ne correspond pas à ses réglages est un piège.
"""
import json
import sys
import zipfile
from pathlib import Path

OVERRIDES = {
    "layer_height": "0.12",
    "sparse_infill_density": "100%",
    "enable_support": "0",
    "brim_type": "no_brim",
}

if len(sys.argv) != 7:
    sys.exit(__doc__)

source, ident, label, width, height, bed_size = (
    sys.argv[1],
    sys.argv[2],
    sys.argv[3],
    int(sys.argv[4]),
    int(sys.argv[5]),
    int(sys.argv[6]),
)

with zipfile.ZipFile(source) as z:
    raw = z.read("Metadata/project_settings.config")
    head = z.read("3D/3dmodel.model")[:16000].decode("utf8", "replace")

cfg = json.loads(raw)
import re

app = re.search(r'<metadata name="Application">([^<]*)</metadata>', head)
orca = re.search(r'<metadata name="OrcaSlicer">([^<]*)</metadata>', head)
if not app:
    sys.exit(f"{source} : pas de balise Application, ce n'est pas un projet Bambu Studio")

printer = str(cfg.get("printer_settings_id", ""))
if not printer:
    sys.exit("printer_settings_id absent du projet source")
# « Bambu Lab H2S 0.4 nozzle » -> « H2S », pour un nom de preset lisible dans le slicer
machine = printer.split(" 0.4 nozzle")[0].removeprefix("Bambu Lab ")

for key, value in OVERRIDES.items():
    if key not in cfg:
        sys.exit(f"la clé {key} manque dans le projet source — refus d'inventer une valeur")
    cfg[key] = value
cfg["print_settings_id"] = f"0.12mm Litho Printland @BBL {machine}"

area = cfg.get("printable_area")
if not area:
    sys.exit("printable_area absent : impossible de décrire le plateau")

out = {
    "id": ident,
    "label": label,
    "machine": machine,
    "printer": printer,
    "print": cfg["print_settings_id"],
    "filaments": [str(f) for f in cfg.get("filament_settings_id", [])],
    "bed": [width, height],
    # la valeur passée aux formes, qui raisonnent sur un carré : le plus petit côté
    "bedSize": bed_size,
    "application": app.group(1),
    **({"orca": orca.group(1)} if orca else {}),
    "source": Path(source).name,
    "overrides": OVERRIDES,
    "config": cfg,
}

target = Path(__file__).resolve().parent.parent / "src/data/workshop" / f"{ident}.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print(
    f"{target.relative_to(Path.cwd() if Path.cwd().is_relative_to(target.parents[2]) else target.parents[2])} : "
    f"{ident} — {machine}, plateau {width}×{height}, {len(cfg)} clés, "
    f"{target.stat().st_size / 1024:.0f} Ko"
)
