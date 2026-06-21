import json
from pathlib import Path

deck = json.loads(Path("../data/balkan.json").read_text(encoding="utf-8"))

BASE_URL = "https://tvoj-domen.no/index.html"

for card in deck["cards"]:
    url = f"{BASE_URL}?deck={deck['slug']}&id={card['id']}"
    print(card["id"], url)
