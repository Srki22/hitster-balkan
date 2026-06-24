#!/usr/bin/env python3
# Popunjava youtube_id za data/balkan.json koristeći yt-dlp search.
# Ne skida pesme, samo traži prvi YouTube rezultat i upisuje video ID.
#
# Instalacija:
#   pip install yt-dlp
#
# Pokretanje iz root foldera projekta:
#   python tools/fill_youtube_ids.py

import json
from pathlib import Path
from yt_dlp import YoutubeDL

deck_path = Path("data/balkan.json")
deck = json.loads(deck_path.read_text(encoding="utf-8"))

ydl_opts = {"quiet": True, "skip_download": True, "extract_flat": True, "default_search": "ytsearch1"}

def find_video_id(query):
    with YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(f"ytsearch1:{query}", download=False)
    entries = info.get("entries") or []
    if not entries:
        return "", ""
    e = entries[0]
    return e.get("id", ""), e.get("title", "")

for card in deck["cards"]:
    clip = card.setdefault("clip", {})
    if clip.get("youtube_id"):
        continue
    query = f'{card["artist"]} {card["title"]} official audio'
    print(f'{card["id"]}: {query}')
    video_id, found_title = find_video_id(query)
    clip["type"] = "youtube"
    clip["youtube_id"] = video_id
    clip.setdefault("youtube_start", 0)
    clip.setdefault("youtube_end", 0)
    card["notes"] = (card.get("notes", "") + f" | YT candidate: {found_title}").strip(" |")

deck_path.write_text(json.dumps(deck, ensure_ascii=False, indent=2), encoding="utf-8")
print("Done. Review data/balkan.json before using.")
