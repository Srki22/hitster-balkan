# Hitster Balkan App — Option C MVP

Ovo je statički prototip aplikacije za privatni Hitster-style špil.

## Šta radi sada

- Učitava deck iz `data/balkan.json`
- Koristi stabilne ID-jeve `HB001`–`HB174`
- URL format:
  - `index.html?deck=balkan&id=HB001`
- Ekran prvo prikazuje samo logo i Play/Reveal
- Reveal prikazuje izvođača, pesmu i godinu
- Audio izvori su prazni za sada, ali model podataka već podržava:
  - lokalni audio
  - Spotify URI
  - YouTube video ID
  - YouTube fallback pretragu

## Kako se dodaje novi špil

1. Napravi novi JSON, npr. `data/kids.json`
2. Dodaj ga u `data/decks.json`
3. Koristi ID-jeve kao `KD001`, `KD002`, ...

## Kako će raditi kasnije

Kada dodamo izvore:
- Ako karta ima `clip.type = "spotify"`, aplikacija će koristiti Spotify Web Playback SDK.
- Ako karta ima `clip.type = "youtube"`, koristiće YouTube IFrame API.
- Ako karta ima `clip.type = "local"`, pustiće lokalni audio fajl.

QR kodovi treba da vode na stabilne URL-ove, npr:
`https://tvoj-domen.no/index.html?deck=balkan&id=HB001`

Kasnije se URL može prebaciti na čistiji oblik:
`https://tvoj-domen.no/play/balkan/HB001`

Važno: QR ne treba vezivati direktno za Spotify/YouTube, nego za naše stabilne ID-jeve.
