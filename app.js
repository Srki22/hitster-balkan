
const GOOGLE_FORM_ACTION =
  "https://docs.google.com/forms/d/e/1FAIpQLSfsMEOVkXP_jZHoxsYcgbIacA2BdYL4B9T3oTzq9rC3QLaxlA/formResponse";

const FORM_FIELDS = {
  card_id: "entry.775183994",
  artist: "entry.1406133142",
  title: "entry.1851483496",
  year: "entry.40484848",
  reason: "entry.1982990531",
  youtube_id: "entry.728380295",
  page_url: "entry.1576654673"
};

const qs = new URLSearchParams(window.location.search);
const deckSlug = qs.get("deck") || "balkan";
let cardId = (qs.get("id") || "").toUpperCase();
const mode = qs.get("mode") || (cardId ? "card" : "shuffle");
const el = id => document.getElementById(id);

let deck = null;
let card = null;
let used = new Set();
let ytPlayer = null;
let youtubeReady = false;
let pendingPlay = false;

window.onYouTubeIframeAPIReady = () => {
  youtubeReady = true;
  if (pendingPlay) startPlayback();
};

async function loadDeck() {
  const decks = await fetch("data/decks.json", {cache: "no-store"}).then(r => r.json());
  const deckMeta = decks.decks.find(d => d.slug === deckSlug) || decks.decks[0];
  deck = await fetch(deckMeta.file, {cache: "no-store"}).then(r => r.json());
}

function pickRandomCard() {
  if (used.size >= deck.cards.length) used.clear();
  const available = deck.cards.filter(c => !used.has(c.id));
  card = available[Math.floor(Math.random() * available.length)];
  used.add(card.id);
}

function pickCardById(id) {
  card = deck.cards.find(c => c.id === id);
}

async function init() {
  await loadDeck();
  if (mode === "shuffle" && !cardId) {
    pickRandomCard();
    el("nextBtn").classList.remove("hidden");
  } else {
    pickCardById(cardId);
  }
  if (!card) {
    el("state").textContent = "Karta nije pronađena.";
    return;
  }
  bindControls();
  renderHidden();
  await attemptAutoplay();
}

function bindControls() {
  el("controls").classList.remove("hidden");
  el("startBtn").onclick = () => startPlayback();
  el("replayBtn").onclick = () => startPlayback();
  el("revealBtn").onclick = reveal;
  el("reportBtn").onclick = reportSong;
  el("nextBtn").onclick = nextRandom;
}

function renderHidden() {
  el("state").textContent = card.id;
  el("answer").classList.add("hidden");
  el("status").innerHTML = "";
}

async function attemptAutoplay() {
  const ok = await startPlayback(true);
  if (!ok) el("startBtn").classList.remove("hidden");
}

async function startPlayback(silentAttempt=false) {
  const clip = card.clip || {};
  const audio = el("audio");
  el("status").innerHTML = "";

  if (clip.type === "local" && clip.local) {
    audio.src = clip.local;
    try {
      await audio.play();
      el("startBtn").classList.add("hidden");
      el("status").innerHTML = "<span class='playing'>Playing...</span>";
      return true;
    } catch (err) {
      if (!silentAttempt) el("status").textContent = "Browser je blokirao autoplay. Tapni opet.";
      return false;
    }
  }

  if ((clip.type === "youtube" || !clip.type) && clip.youtube_id) {
    if (!youtubeReady || typeof YT === "undefined") {
      pendingPlay = true;
      return false;
    }
    pendingPlay = false;
    playYouTube(clip.youtube_id, clip.youtube_start || 0, clip.youtube_end || 0);
    el("startBtn").classList.add("hidden");
    el("status").innerHTML = "<span class='playing'>Playing...</span>";
    return true;
  }

  if (clip.spotify_uri) {
    el("status").textContent = "Spotify URI postoji, ali Spotify Web Playback SDK nije još povezan.";
    return false;
  }

  const url = card.full?.youtube_url || clip.youtube_search || "";
  el("status").innerHTML = url
    ? `Nema youtube_id za ovu kartu. <a target="_blank" rel="noreferrer" href="${url}">Proveri izvor</a>`
    : "Nema izvora za ovu kartu.";
  return false;
}

function playYouTube(videoId, startSeconds=0, endSeconds=0) {
  const vars = { autoplay: 1, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, playsinline: 1, start: startSeconds || 0 };
  if (endSeconds && endSeconds > startSeconds) vars.end = endSeconds;

  if (!ytPlayer) {
    ytPlayer = new YT.Player("ytHolder", {
      width: "1",
      height: "1",
      videoId,
      playerVars: vars,
      events: {
        onReady: e => { e.target.setVolume(85); e.target.playVideo(); },
        onError: () => {
          el("status").textContent = "YouTube ne može da pusti ovaj video. Proveri youtube_id.";
          el("startBtn").classList.remove("hidden");
        }
      }
    });
  } else {
    ytPlayer.loadVideoById({videoId, startSeconds: startSeconds || 0, endSeconds: endSeconds || undefined});
    ytPlayer.setVolume(85);
    ytPlayer.playVideo();
  }
}

function stopPlayback() {
  const audio = el("audio");
  audio.pause();
  if (ytPlayer && ytPlayer.stopVideo) ytPlayer.stopVideo();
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

async function nextRandom() {
  stopPlayback();
  el("startBtn").classList.add("hidden");
  pickRandomCard();
  renderHidden();
  await attemptAutoplay();
}

init().catch(err => {
  console.error(err);
  el("state").textContent = "Greška pri učitavanju baze.";
});


function showToast(message) {
  const toast = el("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => {
    toast.classList.add("hidden");
  }, 2500);
}

async function reportSong() {
  const clip = card.clip || {};
  const form = new FormData();

  form.append(FORM_FIELDS.card_id, card.id || "");
  form.append(FORM_FIELDS.artist, card.artist || "");
  form.append(FORM_FIELDS.title, card.title || "");
  form.append(FORM_FIELDS.year, card.year || "");
  form.append(FORM_FIELDS.reason, "bad_link");
  form.append(FORM_FIELDS.youtube_id, clip.youtube_id || "");
  form.append(FORM_FIELDS.page_url, window.location.href);

  try {
    await fetch(GOOGLE_FORM_ACTION, {
      method: "POST",
      mode: "no-cors",
      body: form
    });

    showToast("Hvala na prijavi. Označeno, rešavamo uskoro.");
  } catch (err) {
    console.error(err);
    showToast("Prijava sačuvana lokalno.");
  }

  if (mode === "shuffle") {
    setTimeout(() => {
      nextRandom();
    }, 1500);
  }
}
