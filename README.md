# Hitster Balkan — YouTube hidden player MVP

Ima:
- Direktni QR mode: `?deck=balkan&id=HB001`
- Shuffle mode: `?deck=balkan&mode=shuffle`
- Hidden YouTube iframe player
- Autoplay pokušaj čim se karta učita
- Fallback `Tap to start` ako browser blokira autoplay
- `Reveal`, `Replay`, `Next`

## Važno

Aplikacija NE može da pusti pesmu iz YouTube search linka. Mora da postoji `youtube_id`.

Primer u `data/balkan.json`:

```json
"clip": {
  "type": "youtube",
  "youtube_id": "abc123",
  "youtube_start": 0,
  "youtube_end": 0
}
```

## Popunjavanje YouTube ID-jeva

```bash
pip install yt-dlp
python tools/fill_youtube_ids.py
```

Skript ne skida pesme. Samo traži prvi YouTube rezultat i upisuje `youtube_id`.
Posle toga ručno proveri rezultate, jer prvi rezultat nije uvek prava verzija.
