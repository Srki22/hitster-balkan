const qs = new URLSearchParams(window.location.search);
const deckSlug = qs.get("deck") || "balkan";
const cardId = (qs.get("id") || "").toUpperCase();

const el = id => document.getElementById(id);
let card = null;

async function loadCard() {
  const decks = await fetch("data/decks.json").then(r => r.json());
  const deckMeta = decks.decks.find(d => d.slug === deckSlug) || decks.decks[0];
  const deck = await fetch(deckMeta.file).then(r => r.json());

  card = deck.cards.find(c => c.id === cardId) || deck.cards[0];

  if (!cardId) {
    el("state").textContent = `Demo karta: ${card.id}. Za direktan link koristi ?deck=${deck.slug}&id=${card.id}`;
  } else if (!card) {
    el("state").textContent = "Karta nije pronađena.";
    return;
  } else {
    el("state").textContent = card.id;
  }

  setupPlayer();
}

function setupPlayer() {
  el("player").classList.remove("hidden");

  const clip = card.clip || {};
  const audio = el("audio");
  const external = el("external");

  if (clip.type === "local" && clip.local) {
    audio.src = clip.local;
    el("playBtn").onclick = () => audio.paused ? audio.play() : audio.pause();
    external.textContent = "";
  } else if (clip.type === "spotify" && clip.spotify_uri) {
    external.innerHTML = "Spotify playback će se uključiti u sledećoj fazi preko Spotify Web Playback SDK-a.";
    el("playBtn").onclick = () => alert("Spotify izvor još nije povezan za ovu kartu.");
  } else if (clip.type === "youtube" && clip.youtube_id) {
    external.innerHTML = "YouTube playback će se uključiti u sledećoj fazi preko YouTube IFrame API-ja.";
    el("playBtn").onclick = () => alert("YouTube izvor još nije povezan za ovu kartu.");
  } else {
    external.innerHTML = `Izvor još nije dodat. Privremena pretraga: <a target="_blank" rel="noreferrer" href="${clip.youtube_search}">YouTube</a>`;
    el("playBtn").onclick = () => window.open(clip.youtube_search, "_blank", "noreferrer");
  }

  el("revealBtn").onclick = reveal;
}

function reveal() {
  el("answer").classList.remove("hidden");
  el("artist").textContent = card.artist;
  el("title").textContent = card.title;
  el("year").textContent = card.year;
  el("meta").textContent = `${card.category || ""}${card.difficulty ? " · " + card.difficulty : ""}`;

  const links = [];
  if (card.full?.spotify_uri) links.push(`<a href="${card.full.spotify_uri}">Spotify</a>`);
  if (card.full?.youtube_url) links.push(`<a target="_blank" rel="noreferrer" href="${card.full.youtube_url}">YouTube</a>`);
  el("links").innerHTML = links.join("");
}

loadCard().catch(err => {
  console.error(err);
  el("state").textContent = "Greška pri učitavanju baze.";
});
