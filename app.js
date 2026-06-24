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

const isGameMode = mode === "game";
let game = {
  players: [],
  currentPlayerIndex: 0,
  currentCard: null,
  awaitingGuess: false
};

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

function pickRandomPlayableCard() {
  if (used.size >= deck.cards.length) used.clear();
  const available = deck.cards.filter(c => !used.has(c.id));
  const selected = available[Math.floor(Math.random() * available.length)];
  used.add(selected.id);
  return selected;
}

function randomAnchorYear() {
  return 1960 + Math.floor(Math.random() * (2025 - 1960 + 1));
}

async function init() {
  await loadDeck();

  if (isGameMode) {
    initGameMode();
    return;
  }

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
  el("replayBtn").onclick = replayCurrentCard;
  el("revealBtn").onclick = reveal;
  if (el("reportBtn")) el("reportBtn").onclick = reportSong;
  el("nextBtn").onclick = nextRandom;
  if (el("bankBtn")) el("bankBtn").onclick = bankAndNextPlayer;
  if (el("continueBtn")) el("continueBtn").onclick = continueSamePlayer;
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

async function replayCurrentCard() {
  stopPlayback();
  el("startBtn").classList.add("hidden");
  if (ytPlayer && ytPlayer.destroy) {
    try {
      ytPlayer.destroy();
    } catch (e) {}
    ytPlayer = null;
  }
  pendingPlay = false;
  await attemptAutoplay();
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


function initGameMode() {
  document.querySelector(".card").classList.add("hidden");
  el("setupScreen").classList.remove("hidden");

  const countBox = el("playerCountButtons");
  countBox.innerHTML = "";
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.onclick = () => startPlayerNameEntry(i);
    countBox.appendChild(btn);
  }
}

function startPlayerNameEntry(count) {
  game.players = [];
  game.targetPlayerCount = count;
  game.nameEntryIndex = 1;
  el("playerCountStep").classList.add("hidden");
  el("playerNameStep").classList.remove("hidden");
  askPlayerName();
  el("playerNameConfirm").onclick = confirmPlayerName;
  el("playerNameInput").onkeydown = e => {
    if (e.key === "Enter") confirmPlayerName();
  };
}

function askPlayerName() {
  el("playerNameTitle").textContent = `Ime igrača ${game.nameEntryIndex}`;
  el("playerNameInput").value = "";
  el("playerNameInput").focus();
}

function confirmPlayerName() {
  const name = el("playerNameInput").value.trim() || `Igrač ${game.nameEntryIndex}`;
  const anchorYear = randomAnchorYear();

  game.players.push({ name, score: 1, timeline: [anchorYear] });

  if (game.nameEntryIndex >= game.targetPlayerCount) {
    startGame();
    return;
  }

  game.nameEntryIndex += 1;
  askPlayerName();
}

function startGame() {
  el("setupScreen").classList.add("hidden");
  el("gameScreen").classList.remove("hidden");
  document.querySelector(".card").classList.remove("hidden");
  bindControls();
  el("nextBtn").classList.add("hidden");
  el("gamePanel").classList.remove("hidden");
  startTurn();
}

function currentPlayer() {
  return game.players[game.currentPlayerIndex];
}

async function startTurn() {
  const player = currentPlayer();
  game.currentCard = pickRandomPlayableCard();
  card = game.currentCard;

  renderPlayers();
  renderHidden();
  renderGamePanel();
  el("afterCorrect").classList.add("hidden");
  el("gameResult").classList.add("hidden");
  game.awaitingGuess = true;

  await attemptAutoplay();
}

function renderPlayers() {
  const list = el("playersList");
  list.innerHTML = "";

  game.players.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "player-row" + (i === game.currentPlayerIndex ? " active" : "");
    row.innerHTML = `<span class="player-name">${escapeHtml(p.name)}</span><span class="player-score">${p.score}/10</span>`;
    list.appendChild(row);
  });
}

function renderGamePanel() {
  const player = currentPlayer();
  const sorted = [...player.timeline].sort((a, b) => a - b);

  el("turnInfo").textContent = `${player.name} igra — ubaci novu pesmu na timeline`;

  const timeline = el("timeline");
  timeline.innerHTML = "";

  sorted.forEach((year, index) => {
    const cardEl = document.createElement("div");
    cardEl.className = "timeline-card";

    const left = document.createElement("button");
    left.className = "timeline-arrow timeline-arrow-left";
    left.textContent = "←";
    left.title = "Pre ove godine";
    left.onclick = () => submitGuess({
      min: index === 0 ? -Infinity : sorted[index - 1],
      max: year
    });

    const yearEl = document.createElement("div");
    yearEl.className = "timeline-card-year";
    yearEl.textContent = year;

    const right = document.createElement("button");
    right.className = "timeline-arrow timeline-arrow-right";
    right.textContent = "→";
    right.title = "Posle ove godine";
    right.onclick = () => submitGuess({
      min: year,
      max: index === sorted.length - 1 ? Infinity : sorted[index + 1]
    });

    cardEl.appendChild(left);
    cardEl.appendChild(yearEl);
    cardEl.appendChild(right);
    timeline.appendChild(cardEl);
  });

  const box = el("guessSlots");
  box.innerHTML = `<div class="song-card-unknown">
    <div class="song-card-icon">♪</div>
    <div class="song-card-title">Nova pesma</div>
    <div class="song-card-help">Klikni ← ili → na timeline kartici gde misliš da pripada.</div>
  </div>`;
}

function buildSlots(years) {
  const slots = [];
  slots.push({ label: `Pre ili u ${years[0]}`, min: -Infinity, max: years[0] });

  for (let i = 0; i < years.length - 1; i++) {
    slots.push({ label: `${years[i]} — ${years[i + 1]}`, min: years[i], max: years[i + 1] });
  }

  slots.push({ label: `${years[years.length - 1]} ili posle`, min: years[years.length - 1], max: Infinity });
  return slots;
}

function submitGuess(slot) {
  if (!game.awaitingGuess) return;

  game.awaitingGuess = false;
  const player = currentPlayer();
  const songYear = Number(card.year);
  const correct = songYear >= slot.min && songYear <= slot.max;

  reveal();

  const result = el("gameResult");
  result.classList.remove("hidden", "correct", "wrong");

  if (correct) {
    player.score += 1;
    player.timeline.push(songYear);
    player.timeline.sort((a, b) => a - b);

    result.classList.add("correct");
    result.textContent = `Tačno! ${card.artist} — ${card.title} (${songYear}). ${player.name} sada ima ${player.score} poena.`;

    renderPlayers();
    renderGamePanel();

    if (player.score >= 10) {
      endGame(player);
      return;
    }

    el("afterCorrect").classList.remove("hidden");
  } else {
    result.classList.add("wrong");
    result.textContent = `Netačno. Pesma je iz ${songYear}. ${player.name} ostaje na ${player.score} poena.`;
    setTimeout(nextPlayerTurn, 2200);
  }
}

function bankAndNextPlayer() {
  nextPlayerTurn();
}

function continueSamePlayer() {
  startTurn();
}

function nextPlayerTurn() {
  game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
  startTurn();
}

function endGame(player) {
  stopPlayback();
  el("guessSlots").innerHTML = "";
  el("afterCorrect").classList.add("hidden");
  el("turnInfo").textContent = `Pobednik: ${player.name}`;
  const result = el("gameResult");
  result.classList.remove("hidden", "wrong");
  result.classList.add("correct");
  result.textContent = `${player.name} je prvi stigao do 10 poena!`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

init().catch(err => {
  console.error(err);
  el("state").textContent = "Greška pri učitavanju baze.";
});


function showToast(message) {
  const toast = el("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 2500);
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
    await fetch(GOOGLE_FORM_ACTION, { method: "POST", mode: "no-cors", body: form });
    showToast("Hvala na prijavi. Označeno, rešavamo uskoro.");
  } catch (err) {
    console.error(err);
    showToast("Prijava nije poslata. Probaj ponovo.");
  }

  if (isGameMode) {
    setTimeout(() => {
      startTurn();
    }, 900);
  } else if (mode === "shuffle") {
    setTimeout(() => nextRandom(), 1500);
  }
}
