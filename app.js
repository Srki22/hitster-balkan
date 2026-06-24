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
