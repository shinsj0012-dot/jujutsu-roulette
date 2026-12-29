import { TOJI, groupLabel, subgroupLabel } from "./data/characters.js";
import {
  getEligibleCharacters,
  getGroupOptions,
  getOptionProbabilities,
  getSpecialOptions,
  getSubgroupOptions,
  SPECIAL_OUTCOMES,
  uniformPick,
  weightedPick,
} from "./logic/roulette.js";

const STORAGE_KEY = "jujutsu-roulette-state-v1";
const SPIN_DURATION = 3600;
const REEL_ROW_HEIGHT = 64;
const appElement = document.querySelector("#app");
const noticeElement = document.querySelector("#notice");

let notice = "";
let spinState = null;
let spinTimer = null;
let spinFinished = false;

function createInitialState() {
  return {
    playersDraft: ["플레이어 1"],
    history: [],
    currentRound: null,
    recentRound: null,
    nextRoundNumber: 1,
  };
}

function loadState() {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) return createInitialState();
    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed.playersDraft) || !Array.isArray(parsed.history)) {
      throw new Error("저장된 기록의 형식이 올바르지 않습니다.");
    }
    return { ...createInitialState(), ...parsed };
  } catch (error) {
    notice = `저장된 데이터를 불러오지 못했습니다. 새 기록으로 시작합니다. (${error.message})`;
    return createInitialState();
  }
}

let state = loadState();

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    showNotice(`브라우저에 기록을 저장하지 못했습니다. (${error.message})`);
    return false;
  }
}

function showNotice(message) {
  notice = message;
  renderNotice();
}

function renderNotice() {
  noticeElement.textContent = notice;
  noticeElement.hidden = !notice;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function currentPlayer() {
  if (!state.currentRound) return null;
  return state.currentRound.players[state.currentRound.currentPlayerIndex] ?? null;
}

function allCurrentRoundPlayers() {
  return state.currentRound?.players ?? [];
}

function tojiAlreadyDrawn() {
  return allCurrentRoundPlayers().some(
    (player) => player.special === SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION,
  );
}

function tojiAlreadyDrawnByAnotherPlayer(player) {
  return allCurrentRoundPlayers().some(
    (entry) => entry !== player && entry.special === SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION,
  );
}

function usedTechniques() {
  return allCurrentRoundPlayers()
    .filter((player) => player.character && player.character !== TOJI.name && player.technique)
    .map((player) => player.technique);
}

function usedSubgroups() {
  return allCurrentRoundPlayers()
    .filter((player) => player.subgroup === "kamo" || player.subgroup === "kyoto")
    .map((player) => player.subgroup);
}

function charactersForCurrentPlayer() {
  const player = currentPlayer();
  if (!player?.group) return [];
  return getEligibleCharacters(player.group, player.subgroup, usedTechniques());
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(isoDate));
}

function renderPlayerSetup() {
  const players = state.playersDraft;
  return `
    <section class="panel setup-panel">
      <div class="panel-heading">
        <div>
          <p class="section-kicker">ROUND SETUP</p>
          <h2>플레이어 준비</h2>
        </div>
        <span class="count-badge">${players.length}명</span>
      </div>
      <p class="panel-description">이름을 입력하고 순서를 정하세요. 룰렛은 위에서부터 진행됩니다.</p>
      <form class="player-form" id="add-player-form">
        <label class="sr-only" for="player-name">플레이어 이름</label>
        <input id="player-name" name="playerName" maxlength="24" placeholder="플레이어 이름 입력" autocomplete="off" />
        <button class="button button-secondary" type="submit">추가 <span aria-hidden="true">+</span></button>
      </form>
      <ol class="player-list">
        ${players.map((name, index) => `
          <li class="player-list-item">
            <span class="player-order">${String(index + 1).padStart(2, "0")}</span>
            <span class="player-name">${escapeHtml(name)}</span>
            <button class="icon-button remove-player" type="button" data-index="${index}" aria-label="${escapeHtml(name)} 삭제">×</button>
          </li>`).join("")}
      </ol>
      <button class="button button-primary start-button" id="start-round" type="button" ${players.length ? "" : "disabled"}>
        <span>새 판 시작</span><span aria-hidden="true">↗</span>
      </button>
      <p class="helper-note"><span class="note-mark">!</span> 새 판을 시작해도 이전 판 기록은 보존됩니다.</p>
    </section>
  `;
}

function stageListMarkup(player) {
  const stages = [
    { id: "special", label: "특수 능력", value: player.special },
    { id: "group", label: "그룹", value: player.group ? groupLabel(player.group) : null },
    { id: "subgroup", label: "하위 그룹", value: player.subgroup ? subgroupLabel(player.subgroup) : null },
    { id: "character", label: "캐릭터", value: player.character },
  ];
  const currentIndex = ["special", "group", "subgroup", "character", "done"].indexOf(player.stage);
  const tojiResult = player.special === SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION;
  const subgroupNotUsed = player.group && !["clan", "sorcerer"].includes(player.group);
  return `
    <ol class="stage-list" aria-label="추첨 진행 단계">
      ${stages.map((stage, index) => {
        const skipped =
          (tojiResult && (stage.id === "group" || stage.id === "subgroup")) ||
          (subgroupNotUsed && stage.id === "subgroup");
        const completed = stage.value || skipped || (player.stage === "done" && stage.id !== "character");
        const active = player.stage === stage.id;
        return `
          <li class="stage-item ${completed ? "is-complete" : ""} ${active ? "is-active" : ""} ${skipped ? "is-skipped" : ""}">
            <span class="stage-number">${skipped ? "—" : String(index + 1).padStart(2, "0")}</span>
            <span class="stage-label">${stage.label}</span>
            <span class="stage-value">${skipped ? "생략" : escapeHtml(stage.value || "???")}</span>
          </li>`;
      }).join("")}
    </ol>
  `;
}

function stageInfo(player) {
  const info = {
    special: {
      eyebrow: "01 / SPECIAL ABILITY",
      title: "특수 능력",
      description: tojiAlreadyDrawn()
        ? "천여주박은 이미 배정됨 · 육안과 없음은 1:98 가중치"
        : "육안 1% · 천여주박 1% · 특수 능력 없음 98%",
    },
    group: {
      eyebrow: "02 / GROUP",
      title: "그룹",
      description: "네 그룹 중 하나를 같은 확률로 추첨합니다.",
    },
    subgroup: {
      eyebrow: "03 / SUBGROUP",
      title: "하위 그룹",
      description: "선택된 그룹 안에서 소속을 정합니다.",
    },
    character: {
      eyebrow: "04 / CHARACTER",
      title: "캐릭터 & 술식",
      description: "이미 나온 술식은 이번 판에서 다시 나오지 않습니다.",
    },
    done: {
      eyebrow: "RESULT / COMPLETE",
      title: "선택 완료",
      description: "모든 결과가 공개되었습니다.",
    },
  };
  return info[player.stage];
}

function currentStageResult(player) {
  switch (player.stage) {
    case "special":
      return player.special ? `<span class="result-chip ${player.special === SPECIAL_OUTCOMES.SIX_EYES ? "result-blue" : ""}">${escapeHtml(player.special)}</span>` : "";
    case "group":
      return player.group ? `<span class="result-chip">${escapeHtml(groupLabel(player.group))}</span>` : "";
    case "subgroup":
      return player.subgroup ? `<span class="result-chip">${escapeHtml(subgroupLabel(player.subgroup))}</span>` : "";
    case "character":
    case "done":
      if (player.character) {
        return `
          <div class="character-reveal">
            <span class="result-overline">YOUR DESTINY</span>
            <strong>${escapeHtml(player.character)}</strong>
            <span class="technique-label">${escapeHtml(player.technique)}</span>
          </div>`;
      }
      return "";
    default:
      return "";
  }
}

function currentStageOptions(player) {
  if (player.stage === "special") {
    return getSpecialOptions(tojiAlreadyDrawn()).map(({ label }) => label);
  }
  if (player.stage === "group") {
    return getGroupOptions().map(({ label }) => label);
  }
  if (player.stage === "subgroup") {
    return getSubgroupOptions(player.group, usedSubgroups()).map(({ label }) => label);
  }
  if (player.stage === "character") {
    return charactersForCurrentPlayer().map(({ name }) => name);
  }
  return [];
}

function currentProbabilityOptions(player) {
  switch (player.stage) {
    case "special":
      return getSpecialOptions(tojiAlreadyDrawnByAnotherPlayer(player));
    case "group":
      return getGroupOptions();
    case "subgroup": {
      const excluded = usedSubgroups().filter((subgroup) => subgroup !== player.subgroup);
      return getSubgroupOptions(player.group, excluded);
    }
    case "character":
      return charactersForCurrentPlayer().map((character) => ({
        label: `${character.name} — ${character.technique}`,
      }));
    default:
      return [];
  }
}

function renderProbabilityPanel() {
  const player = currentPlayer();
  if (!player) return "";

  if (player.stage === "done") {
    return `
      <section class="panel probability-panel">
        <div class="panel-heading">
          <div><p class="section-kicker">LIVE ODDS</p><h2>실시간 확률</h2></div>
          <span class="count-badge">완료</span>
        </div>
        <p class="panel-description">현재 플레이어의 추첨이 끝났습니다.</p>
        <div class="odds-complete">
          <strong>${escapeHtml(player.character || "캐릭터 결과 없음")}</strong>
          ${player.technique ? `<span>${escapeHtml(player.technique)}</span>` : ""}
          <small>다음 플레이어 차례에 확률표가 갱신됩니다.</small>
        </div>
      </section>
    `;
  }

  const options = getOptionProbabilities(currentProbabilityOptions(player));
  const info = stageInfo(player);
  const numberFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
  const footnote = {
    special: "육안은 여러 명에게 나올 수 있고, 천여주박은 한 판에 한 번만 나옵니다.",
    group: "네 그룹은 모두 같은 확률로 추첨됩니다.",
    subgroup: "이미 나온 카모 가문과 교토 주술고는 이후 후보에서 제외됩니다.",
    character: "이미 나온 술식은 제외하고, 남은 캐릭터를 같은 확률로 추첨합니다.",
  }[player.stage];
  return `
    <section class="panel probability-panel">
      <div class="panel-heading">
        <div><p class="section-kicker">LIVE ODDS / ${info.eyebrow.split(" / ")[0]}</p><h2>실시간 확률</h2></div>
        <span class="count-badge">${options.length}개 후보</span>
      </div>
      <p class="panel-description">${escapeHtml(info.title)} 룰렛의 현재 추첨 확률입니다.</p>
      ${options.length ? `
        <div class="odds-table-wrap">
          <table class="odds-table">
            <thead><tr><th>후보</th><th>확률</th></tr></thead>
            <tbody>
              ${options.map((option) => `
                <tr>
                  <td>${escapeHtml(option.label)}</td>
                  <td>${numberFormat.format(option.probability)}%</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      ` : `<p class="odds-empty">현재 추첨할 수 있는 후보가 없습니다.</p>`}
      <p class="odds-footnote">${escapeHtml(footnote)}</p>
    </section>
  `;
}

function stageHasResult(player) {
  return {
    special: Boolean(player.special),
    group: Boolean(player.group),
    subgroup: Boolean(player.subgroup),
    character: Boolean(player.character),
    done: true,
  }[player.stage];
}

function renderActiveRound() {
  const round = state.currentRound;
  const player = currentPlayer();
  if (!round || !player) return "";
  const info = stageInfo(player);
  const options = currentStageOptions(player);
  const hasResult = stageHasResult(player);
  const stageIsSkippable = player.stage === "character" && options.length === 0;
  const result = currentStageResult(player);
  const isToji = player.special === SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION;
  const revealedPlayers = round.players.filter(
    (entry, index) => entry.stage === "done" && (index < round.currentPlayerIndex || entry === player),
  );
  const wheelContent = spinState
    ? `<div class="reel-window" aria-label="룰렛 진행 중" aria-busy="true"><div class="reel-track" id="reel-track">${spinState.reelItems.map((label) => `<div class="reel-item">${escapeHtml(label)}</div>`).join("")}</div></div>`
    : `<div class="reel-window reel-idle"><div class="idle-symbol">${hasResult ? "✦" : "?"}</div><span>${hasResult ? "RESULT LOCKED" : "READY TO SPIN"}</span></div>`;

  let action = "";
  if (player.stage === "done") {
    action = `<button class="button button-primary spin-button" id="finish-player">다음 플레이어 <span aria-hidden="true">→</span></button>`;
  } else if (stageIsSkippable) {
    action = `
      <div class="empty-pool">
        <strong>이 그룹에서 남은 술식이 없습니다.</strong>
        <span>중복을 허용하지 않기 위해 이번 플레이어를 결과 없음으로 완료할 수 있습니다.</span>
      </div>
      <button class="button button-secondary spin-button" id="skip-player">캐릭터 없이 완료</button>`;
  } else if (hasResult) {
    const nextLabel = player.stage === "special" ? "그룹 룰렛으로" : player.stage === "group"
      ? (player.group === "clan" || player.group === "sorcerer" ? "하위 그룹 룰렛으로" : "캐릭터 룰렛으로")
      : "캐릭터 룰렛으로";
    action = `<button class="button button-primary spin-button" id="continue-stage">${nextLabel} <span aria-hidden="true">→</span></button>`;
  } else {
    action = `<button class="button button-primary spin-button" id="spin-button" ${spinState ? "disabled" : ""}>
      ${spinState ? "운명을 정하는 중..." : `${player.stage === "character" ? "캐릭터" : info.title} 룰렛 돌리기`}
      <span aria-hidden="true">${spinState ? "◌" : "↻"}</span>
    </button>`;
  }

  return `
    <section class="panel game-panel">
      <div class="round-topline">
        <div>
          <p class="section-kicker">ROUND ${String(round.number).padStart(2, "0")} / PLAYER ${String(round.currentPlayerIndex + 1).padStart(2, "0")}</p>
          <h2>${escapeHtml(player.name)}<span class="player-title">님의 운명</span></h2>
        </div>
        <span class="turn-badge"><span class="status-dot"></span>${round.currentPlayerIndex + 1} / ${round.players.length}</span>
      </div>
      ${stageListMarkup(player)}
      <div class="roulette-card ${player.special === SPECIAL_OUTCOMES.SIX_EYES ? "roulette-blue" : ""} ${isToji ? "roulette-toji" : ""}">
        <div class="roulette-card-top">
          <div>
            <p class="section-kicker">${info.eyebrow}</p>
            <h3>${info.title}</h3>
            <p class="roulette-description">${info.description}</p>
          </div>
          <span class="roulette-ornament" aria-hidden="true">✳</span>
        </div>
        ${wheelContent}
        <div class="result-area ${hasResult ? "has-result" : ""}">${result || (player.stage === "done" ? `<span class="result-chip">캐릭터 결과 없음</span>` : `<span class="mystery-label">결과는 버튼을 누른 뒤 공개됩니다</span>`)}</div>
        <div class="roulette-actions">${action}</div>
        ${player.stage === "character" && options.length > 0 ? `<p class="remaining-note">남은 후보 <strong>${options.length}</strong>명 · 술식 중복 방지 적용 중</p>` : ""}
      </div>
      <div class="round-roster">
        <span class="roster-heading">이번 판 플레이어</span>
        <div class="roster-list">
          ${round.players.map((entry, index) => `
            <span class="roster-pill ${index === round.currentPlayerIndex ? "roster-current" : ""} ${entry.stage === "done" ? "roster-done" : ""}">
              <span>${String(index + 1).padStart(2, "0")}</span>${escapeHtml(entry.name)}
            </span>`).join("")}
        </div>
      </div>
      ${revealedPlayers.length ? `
        <div class="revealed-results">
          <span class="roster-heading">이미 공개된 결과</span>
          ${revealedPlayers.map((entry) => `
            <div class="revealed-result">
              <strong>${escapeHtml(entry.name)}</strong>
              <span>${escapeHtml(entry.character ? `${entry.character} — ${entry.technique}` : "캐릭터 결과 없음")}</span>
            </div>`).join("")}
        </div>` : ""}
    </section>
  `;
}

function renderRoundResults(round, isRecent = false) {
  if (!round) return "";
  return `
    <div class="result-table-wrap">
      <table class="result-table">
        <thead><tr><th>플레이어</th><th>특수 능력</th><th>그룹 / 하위 그룹</th><th>캐릭터 / 술식</th></tr></thead>
        <tbody>
          ${round.players.map((player) => `
            <tr>
              <td><strong>${escapeHtml(player.name)}</strong></td>
              <td>${escapeHtml(player.special || "—")}</td>
              <td>${player.group ? `${escapeHtml(groupLabel(player.group))}${player.subgroup ? ` · ${escapeHtml(subgroupLabel(player.subgroup))}` : ""}` : "—"}</td>
              <td>${player.character ? `<strong>${escapeHtml(player.character)}</strong><small>${escapeHtml(player.technique)}</small>` : "결과 없음"}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>
    ${isRecent ? `<button class="button button-primary start-button" id="start-next-round"><span>다음 판 시작</span><span aria-hidden="true">↗</span></button>` : ""}
  `;
}

function renderCompletedRound() {
  const round = state.recentRound;
  if (!round) return "";
  return `
    <section class="panel completed-panel">
      <div class="panel-heading">
        <div><p class="section-kicker">ROUND ${String(round.number).padStart(2, "0")} / COMPLETE</p><h2>이번 판 결과</h2></div>
        <span class="complete-mark" aria-label="완료">✓</span>
      </div>
      <p class="panel-description">모든 플레이어의 결과가 공개되었습니다.</p>
      ${renderRoundResults(round, true)}
    </section>
  `;
}

function renderHistory() {
  const history = [...state.history].reverse();
  return `
    <section class="panel history-panel">
      <div class="panel-heading">
        <div><p class="section-kicker">ARCHIVE / LOCAL</p><h2>지난 판 기록</h2></div>
        <span class="count-badge">${history.length}판</span>
      </div>
      <p class="panel-description">기록은 이 브라우저에 자동 저장됩니다.</p>
      ${history.length ? `
        <div class="history-actions">
          <button class="text-button" id="copy-history" type="button">전체 결과 복사</button>
          <button class="text-button text-danger" id="clear-history" type="button">전체 기록 초기화</button>
        </div>
        <div class="history-list">
          ${history.map((round) => `
            <details class="history-entry">
              <summary>
                <span class="history-round">ROUND ${String(round.number).padStart(2, "0")}</span>
                <span class="history-entry-players">${round.players.length}명 · ${round.players.map((player) => escapeHtml(player.name)).join(", ")}</span>
                <time datetime="${escapeHtml(round.completedAt)}">${formatDate(round.completedAt)}</time>
              </summary>
              ${renderRoundResults(round)}
            </details>`).join("")}
        </div>
      ` : `
        <div class="empty-history">
          <span class="empty-history-icon" aria-hidden="true">⌁</span>
          <strong>아직 저장된 기록이 없어요.</strong>
          <span>한 판을 완료하면 여기에 결과가 남습니다.</span>
        </div>
      `}
    </section>
  `;
}

function render() {
  renderNotice();
  const active = Boolean(state.currentRound);
  appElement.innerHTML = `
    <div class="content-grid ${active ? "is-playing" : ""}">
      <div class="primary-column">
        ${active ? renderActiveRound() : `${renderPlayerSetup()}${renderCompletedRound()}`}
      </div>
      <aside class="secondary-column">${active ? renderProbabilityPanel() : ""}${renderHistory()}</aside>
    </div>
  `;
  bindEvents();
  if (spinState) animateReel();
}

function bindEvents() {
  document.querySelector("#add-player-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("playerName") ?? "").trim();
    if (!name) return showNotice("플레이어 이름을 입력해 주세요.");
    state.playersDraft.push(name);
    notice = "";
    persistState();
    render();
  });

  document.querySelectorAll(".remove-player").forEach((button) => {
    button.addEventListener("click", () => {
      state.playersDraft.splice(Number(button.dataset.index), 1);
      persistState();
      render();
    });
  });

  document.querySelector("#start-round")?.addEventListener("click", startRound);
  document.querySelector("#start-next-round")?.addEventListener("click", startRound);
  document.querySelector("#spin-button")?.addEventListener("click", spinCurrentStage);
  document.querySelector("#continue-stage")?.addEventListener("click", continueStage);
  document.querySelector("#finish-player")?.addEventListener("click", finishPlayer);
  document.querySelector("#skip-player")?.addEventListener("click", skipPlayer);
  document.querySelector("#copy-history")?.addEventListener("click", copyHistory);
  document.querySelector("#clear-history")?.addEventListener("click", clearHistory);
}

function startRound() {
  if (!state.playersDraft.length) {
    showNotice("새 판을 시작하려면 플레이어를 한 명 이상 추가해 주세요.");
    return;
  }
  state.currentRound = {
    number: state.nextRoundNumber,
    currentPlayerIndex: 0,
    players: state.playersDraft.map((name, index) => ({
      id: `${Date.now()}-${index}`,
      name,
      special: null,
      group: null,
      subgroup: null,
      character: null,
      technique: null,
      stage: "special",
    })),
  };
  state.recentRound = null;
  notice = "";
  persistState();
  render();
}

function spinCurrentStage() {
  if (spinState) return;
  const player = currentPlayer();
  if (!player) return;

  let options;
  let winner;
  if (player.stage === "special") {
    options = getSpecialOptions(tojiAlreadyDrawn());
    winner = weightedPick(options);
  } else if (player.stage === "group") {
    options = getGroupOptions();
    winner = uniformPick(options).value;
  } else if (player.stage === "subgroup") {
    options = getSubgroupOptions(player.group, usedSubgroups());
    winner = uniformPick(options).value;
  } else if (player.stage === "character") {
    const candidates = charactersForCurrentPlayer();
    if (!candidates.length) {
      showNotice("이 그룹에 남은 중복되지 않는 술식이 없습니다. 캐릭터 없이 완료할 수 있습니다.");
      return;
    }
    options = candidates.map((character) => ({ value: character, label: character.name }));
    winner = uniformPick(options).value;
  } else {
    return;
  }

  const winnerIndex = options.findIndex((option) => option.value === winner);
  const labels = options.map(({ label }) => label);
  const loops = 14;
  const targetIndex = loops * labels.length + winnerIndex;
  const reelItems = Array.from(
    { length: targetIndex + labels.length },
    (_, index) => labels[index % labels.length],
  );
  spinState = { stage: player.stage, winner, reelItems, targetIndex };
  spinFinished = false;
  render();
}

function animateReel() {
  const track = document.querySelector("#reel-track");
  if (!track || track.dataset.animating === "true") return;
  track.dataset.animating = "true";
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!spinState || !track.isConnected) return;
      track.style.transition = `transform ${SPIN_DURATION}ms cubic-bezier(0.11, 0.72, 0.12, 1)`;
      track.style.transform = `translateY(-${spinState.targetIndex * REEL_ROW_HEIGHT}px)`;
      track.addEventListener("transitionend", (event) => {
        if (event.propertyName === "transform") finishSpin();
      }, { once: true });
      spinTimer = window.setTimeout(finishSpin, SPIN_DURATION + 300);
    });
  });
}

function finishSpin() {
  if (spinFinished || !spinState) return;
  spinFinished = true;
  window.clearTimeout(spinTimer);
  const { stage, winner } = spinState;
  const player = currentPlayer();

  if (stage === "special") {
    player.special = winner;
    if (winner === SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION) {
      player.character = TOJI.name;
      player.technique = TOJI.technique;
      player.stage = "done";
    }
  } else if (stage === "group") {
    player.group = winner;
  } else if (stage === "subgroup") {
    player.subgroup = winner;
  } else if (stage === "character") {
    player.character = winner.name;
    player.technique = winner.technique;
    player.stage = "done";
  }

  spinState = null;
  notice = "";
  persistState();
  render();
}

function continueStage() {
  const player = currentPlayer();
  if (!player) return;

  if (player.stage === "special") {
    player.stage = "group";
  } else if (player.stage === "group") {
    player.stage = player.group === "clan" || player.group === "sorcerer" ? "subgroup" : "character";
  } else if (player.stage === "subgroup") {
    player.stage = "character";
  } else {
    return;
  }
  notice = "";
  persistState();
  render();
}

function finishPlayer() {
  const round = state.currentRound;
  if (!round) return;
  if (round.currentPlayerIndex < round.players.length - 1) {
    round.currentPlayerIndex += 1;
  } else {
    const completed = { ...round, completedAt: new Date().toISOString() };
    state.history.push(completed);
    state.recentRound = completed;
    state.nextRoundNumber = completed.number + 1;
    state.currentRound = null;
  }
  notice = "";
  persistState();
  render();
}

function skipPlayer() {
  const player = currentPlayer();
  if (!player || player.stage !== "character" || charactersForCurrentPlayer().length) return;
  player.stage = "done";
  player.character = null;
  player.technique = null;
  notice = "";
  persistState();
  render();
}

function resultText(round) {
  return [
    `ROUND ${round.number}`,
    ...round.players.map((player) => [
      `${player.name}`,
      `  특수 능력: ${player.special || "—"}`,
      `  그룹: ${player.group ? groupLabel(player.group) : "—"}${player.subgroup ? ` / ${subgroupLabel(player.subgroup)}` : ""}`,
      `  캐릭터: ${player.character || "결과 없음"}${player.technique ? ` — ${player.technique}` : ""}`,
    ].join("\n")),
  ].join("\n\n");
}

async function copyHistory() {
  const text = [...state.history].reverse().map(resultText).join("\n\n────────────\n\n");
  try {
    await navigator.clipboard.writeText(text);
    showNotice("전체 결과를 클립보드에 복사했습니다.");
  } catch (error) {
    showNotice(`결과를 복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요. (${error.message})`);
  }
}

function clearHistory() {
  const confirmed = window.confirm("지난 판 기록을 모두 삭제할까요? 진행 중인 판은 유지됩니다.");
  if (!confirmed) return;
  state.history = [];
  state.recentRound = null;
  state.nextRoundNumber = state.currentRound ? state.currentRound.number + 1 : 1;
  notice = "";
  persistState();
  render();
}

document.querySelector("#footer-year").textContent = new Date().getFullYear();
render();
