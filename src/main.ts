import { demoPhrases } from "./data";
import { createXIntentUrl, createXMobileUrl } from "./composer";
import { fetchSheetRows, parseSheetHashtags, parseSheetTexts } from "./sheets";
import "./style.css";

const STORAGE_KEY = "hashtag-generator.sheet-url";
const LEGACY_STORAGE_KEY = "hashtag-post-composer.sheet-url";
const DEFAULT_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRYlAxXzb7IKx853ApeEpY_2IxKgxAqiLRrl6gAn2SzONS3859ozouTkHtM-fxYa4RLJ8dKJ6vA2tsD/pub?output=csv";
const SHEET_GIDS = {
  hashtags: "532445170",
  formatted: "0",
  plain: "754127348",
};
const root = document.querySelector<HTMLDivElement>("#app");

if (!root) throw new Error("앱을 표시할 영역을 찾지 못했어요.");

let formattedPhrases = demoPhrases.map((phrase) => phrase.text);
let plainPhrases = demoPhrases.map((phrase) => phrase.text);
let hashtagOptions = demoPhrases.map((phrase) => phrase.hashtag);
let selectedPhrases: string[] = [];

root.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="HashtagGenerator 홈">
        <span class="brand-mark" aria-hidden="true">#</span>
        <span>HashtagGenerator</span>
      </a>
      <span class="top-note"><span class="status-dot"></span> 함께 마음을 전해요</span>
    </header>

    <section class="intro">
      <p class="eyebrow">FAN PROJECT · POST COMPOSER</p>
      <h1><span>X 해시 총공 제너레이터</span></h1>
      <p class="intro-copy">문구는 직접 확인하고, 서로를 존중하는 방식으로 참여해 주세요.</p>
    </section>

    <section class="composer-card" aria-labelledby="composer-title">
      <div class="card-heading">
        <div>
          <p class="step-label">01 / WRITE</p>
          <h2 id="composer-title">응원 문구 만들기</h2>
        </div>
        <span class="sparkle" aria-hidden="true">✳</span>
      </div>

      <div class="hashtag-heading">
        <span class="field-label">오늘의 해시태그</span>
        <span id="hashtag-count" class="muted"></span>
      </div>
      <div id="hashtag-list" class="hashtag-list"></div>

      <fieldset class="format-options">
        <legend class="field-label">등록 방식</legend>
        <label class="format-option">
          <input type="radio" name="post-format" value="formatted" />
          <span>포맷으로 등록하기</span>
        </label>
        <label class="format-option">
          <input type="radio" name="post-format" value="plain" />
          <span>포맷없이 등록하기</span>
        </label>
        <label class="format-option">
          <input type="radio" name="post-format" value="hashtag-only" checked />
          <span>해시태그만 등록하기</span>
        </label>
      </fieldset>

      <div id="phrase-section" class="phrase-section" hidden>
        <div class="phrase-heading">
          <span class="field-label">선택된 문구</span>
          <span id="phrase-count" class="muted"></span>
        </div>
        <div id="phrase-list" class="phrase-list"></div>
      </div>

      <div class="preview">
        <p class="preview-label">게시 미리보기</p>
        <p id="preview-text" class="preview-text"></p>
      </div>

      <div class="post-actions">
        <button id="refresh-button" class="refresh-button" type="button">
          <span aria-hidden="true">↻</span>
          <span>다른 문구 불러오기</span>
        </button>
        <button id="post-button" class="post-button" type="button">
          <span>X에서 이어쓰기</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
      <p class="button-note">X 글쓰기 화면이 열립니다. 내용을 확인한 뒤 직접 게시해 주세요.</p>
      <p id="status-message" class="status-message" role="status" aria-live="polite"></p>
    </section>

    <details class="sheet-settings">
      <summary><span class="sheet-icon" aria-hidden="true">▤</span> 문구 시트 연결 <span class="optional">선택</span></summary>
      <div class="sheet-body">
        <p>웹에 게시된 Google Sheets CSV 주소를 입력하면 문구를 불러옵니다.</p>
        <form id="sheet-form" class="sheet-form">
          <label class="sr-only" for="sheet-url">Google Sheets CSV 주소</label>
          <input id="sheet-url" class="control" type="url" value="${DEFAULT_SHEET_URL}" placeholder="https://docs.google.com/spreadsheets/..." />
          <button class="load-button" type="submit">불러오기</button>
        </form>
        <p class="sheet-help">필수 열: <code>hashtag</code>, <code>text</code> · 선택 열: <code>campaign</code>, <code>source</code><br />시트에서 파일 → 공유 → 웹에 게시로 CSV를 공개해 주세요.</p>
      </div>
    </details>

    <footer>SARR</footer>
  </main>
`;

const hashtagList = root.querySelector<HTMLDivElement>("#hashtag-list")!;
const hashtagCount = root.querySelector<HTMLSpanElement>("#hashtag-count")!;
const phraseSection = root.querySelector<HTMLDivElement>("#phrase-section")!;
const phraseList = root.querySelector<HTMLDivElement>("#phrase-list")!;
const previewText = root.querySelector<HTMLParagraphElement>("#preview-text")!;
const phraseCount = root.querySelector<HTMLSpanElement>("#phrase-count")!;
const statusMessage = root.querySelector<HTMLParagraphElement>("#status-message")!;
const sheetUrlInput = root.querySelector<HTMLInputElement>("#sheet-url")!;
const postButton = root.querySelector<HTMLButtonElement>("#post-button")!;
const refreshButton = root.querySelector<HTMLButtonElement>("#refresh-button")!;
const formatInputs = [...root.querySelectorAll<HTMLInputElement>('input[name="post-format"]')];

function setStatus(message: string, isError = false): void {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function getHashtags(): string[] {
  return [...document.querySelectorAll<HTMLInputElement>("#hashtag-list input:checked")]
    .map((input) => input.value);
}

function getSelectedFormat(): "formatted" | "plain" | "hashtag-only" {
  return formatInputs.find((input) => input.checked)?.value as
    | "formatted"
    | "plain"
    | "hashtag-only";
}

function sample(values: string[], count: number): string[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

function refreshSelectedPhrases(): void {
  const format = getSelectedFormat();
  if (format === "formatted") selectedPhrases = sample(formattedPhrases, 3);
  else if (format === "plain") selectedPhrases = sample(plainPhrases, 1);
  else selectedPhrases = [];
}

function sheetUrlForGid(input: string, gid: string): string {
  const url = new URL(input);
  if (url.pathname.includes("/spreadsheets/d/e/") && url.pathname.endsWith("/pub")) {
    url.search = "";
    url.searchParams.set("gid", gid);
    url.searchParams.set("single", "true");
    url.searchParams.set("output", "csv");
    return url.toString();
  }

  const match = url.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (!match) throw new Error("올바른 Google 스프레드시트 주소가 아니에요.");
  return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv&gid=${encodeURIComponent(gid)}`;
}

async function loadSpreadsheet(input: string): Promise<void> {
  const [formattedRows, plainRows, hashtagRows] = await Promise.all([
    fetchSheetRows(sheetUrlForGid(input, SHEET_GIDS.formatted)),
    fetchSheetRows(sheetUrlForGid(input, SHEET_GIDS.plain)),
    fetchSheetRows(sheetUrlForGid(input, SHEET_GIDS.hashtags)),
  ]);

  formattedPhrases = parseSheetTexts(formattedRows);
  plainPhrases = parseSheetTexts(plainRows);
  hashtagOptions = parseSheetHashtags(hashtagRows).map((value) =>
    value.startsWith("#") ? value : `#${value}`,
  );

  if (!formattedPhrases.length || !plainPhrases.length || !hashtagOptions.length) {
    throw new Error("각 시트에 사용할 문구 또는 해시태그가 없어요.");
  }

  renderHashtags();
  refreshSelectedPhrases();
  renderPhrases();
}

function updateFormatAvailability(): void {
  const formattedInput = formatInputs.find((input) => input.value === "formatted")!;
  formattedInput.disabled = getHashtags().length < 2;
  if (formattedInput.disabled && formattedInput.checked) {
    formatInputs.find((input) => input.value === "hashtag-only")!.checked = true;
  }
}

function buildPost(): string {
  const hashtags = getHashtags();
  if (!hashtags.length) throw new Error("해시태그를 입력해 주세요.");

  const format = getSelectedFormat();
  if (format === "hashtag-only") return hashtags.join("\n");
  if (format === "formatted") {
    if (hashtags.length < 2) throw new Error("포맷으로 등록하려면 해시태그 2개 이상이 필요해요.");
    const lines: string[] = [];
    const length = Math.max(selectedPhrases.length, hashtags.length);
    for (let index = 0; index < length; index += 1) {
      if (selectedPhrases[index]) lines.push(selectedPhrases[index]);
      if (hashtags[index]) lines.push(hashtags[index]);
    }
    return lines.join("\n");
  }

  const text = selectedPhrases[0] ?? "";
  if (!text) throw new Error("일반시트에서 문구를 찾지 못했어요.");
  if (hashtags.length === 1) return `${text}\n${hashtags[0]}`;
  return `${text}\n${hashtags.join("\n")}`;
}

function updatePreview(): void {
  try {
    previewText.textContent = buildPost();
  } catch (error) {
    previewText.textContent = error instanceof Error ? error.message : "";
  }
}

function renderPhrases(): void {
  const format = getSelectedFormat();
  phraseSection.hidden = format === "hashtag-only";
  phraseCount.textContent = `${selectedPhrases.length}개`;
  phraseList.replaceChildren();

  selectedPhrases.forEach((phraseText) => {
    const item = document.createElement("p");
    item.className = "phrase-option";
    item.textContent = phraseText;
    phraseList.append(item);
  });

  updateFormatAvailability();
  updatePreview();
}

function renderHashtags(): void {
  hashtagCount.textContent = `${hashtagOptions.length}개`;
  hashtagList.replaceChildren();

  hashtagOptions.forEach((hashtag) => {
    const label = document.createElement("label");
    label.className = "hashtag-option";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = hashtag;
    input.checked = true;
    input.addEventListener("change", () => {
      updateFormatAvailability();
      updatePreview();
    });

    const text = document.createElement("span");
    text.textContent = hashtag;
    label.append(input, text);
    hashtagList.append(label);
  });
}

formatInputs.forEach((input) => input.addEventListener("change", () => {
  refreshSelectedPhrases();
  renderPhrases();
}));

function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

refreshButton.addEventListener("click", () => {
  refreshSelectedPhrases();
  renderPhrases();
  setStatus("");
});

postButton.addEventListener("click", () => {
  try {
    const post = previewText.textContent?.trim() ?? "";
    if (!post) throw new Error("미리보기 문구를 확인해 주세요.");
    if (isMobileDevice()) {
      window.location.href = createXMobileUrl(post);
    } else {
      const xWindow = window.open(createXIntentUrl(post), "x-composer");
      xWindow?.focus();
    }
    refreshSelectedPhrases();
    renderPhrases();
    setStatus("");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "문구를 확인해 주세요.", true);
  }
});

root.querySelector<HTMLFormElement>("#sheet-form")!.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = sheetUrlInput.value.trim();
  if (!url) {
    setStatus("먼저 Google Sheets 주소를 입력해 주세요.", true);
    return;
  }

  const loadButton = root.querySelector<HTMLButtonElement>(".load-button")!;
  loadButton.disabled = true;
  loadButton.textContent = "불러오는 중…";
  setStatus("");

  try {
    await loadSpreadsheet(url);
    try {
      localStorage.setItem(STORAGE_KEY, url);
      setStatus("스프레드시트 문구와 해시태그를 불러왔어요.");
    } catch {
      setStatus("스프레드시트 문구와 해시태그를 불러왔어요. 주소는 저장하지 못했어요.");
    }
  } catch (error) {
    setStatus(
      error instanceof Error
        ? `${error.message} 시트 공개 설정과 열 이름을 확인해 주세요.`
        : "시트를 불러오지 못했어요.",
      true,
    );
  } finally {
    loadButton.disabled = false;
    loadButton.textContent = "불러오기";
  }
});

sheetUrlInput.value = DEFAULT_SHEET_URL;
renderHashtags();
refreshSelectedPhrases();
renderPhrases();

let savedSheetUrl: string | null = null;
try {
  savedSheetUrl =
    localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
} catch {
  setStatus("브라우저 저장소를 사용할 수 없어 시트 주소를 저장하지 않아요.", true);
}

const sheetUrl = savedSheetUrl || DEFAULT_SHEET_URL;
sheetUrlInput.value = sheetUrl;
void loadSpreadsheet(sheetUrl)
    .then(() => {
      setStatus("스프레드시트 문구와 해시태그를 불러왔어요.");
    })
    .catch(() => {
      setStatus("저장된 시트를 불러오지 못했어요. 주소와 공개 설정을 확인해 주세요.", true);
    });
