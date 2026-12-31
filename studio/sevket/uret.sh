#!/usr/bin/env bash
# Bir bölümü baştan sona üretir:  ./uret.sh bolum01 [genişlik=720] [örnek=8]
set -euo pipefail; cd "$(dirname "$0")"; B=$1; W=${2:-720}; SPP=${3:-8}; T=${TMP_STUDIO:-.uretim}/$B; mkdir -p "$T"
[ -f assets/characters/sevket/sevket.blend ] || python characters/build.py sevket
[ -f assets/characters/psychologist/psikolog.blend ] || python characters/build.py psikolog
[ -f assets/environment/muayenehane.blend ] || python assets/environment/build_env.py
[ -f assets/environment/muayenehane_pisik.blend ] || python assets/environment/bake_env.py 40
python tools/make_sound.py scenes/$B.json
python scenes/$B.py "$T/sahne.blend"
python tools/check_motion.py "$T/sahne.blend" | tail -1
N=$(python -c "import json;print(round(dict(json.load(open('scenes/$B.json'))['cuts'])['SON']*30))")
python renders/render.py "$T/sahne.blend" "$T/kareler" "$W" "$SPP" 0 "$N"
python compositions/compose.py scenes/$B.json "$T/kareler" renders/$B.mp4
