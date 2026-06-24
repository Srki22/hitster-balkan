import json
from pathlib import Path

BASE = "https://srki22.github.io/hitster-balkan/"
deck = json.loads(Path("data/balkan.json").read_text(encoding="utf-8"))

for card in deck["cards"]:
    print(card["id"], f"{BASE}?deck={deck['slug']}&id={card['id']}")
