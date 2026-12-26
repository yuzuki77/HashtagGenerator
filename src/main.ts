import { demoPhrases, type CampaignPhrase } from "./data";
import { composePost, createXIntentUrl } from "./composer";
import { fetchPhrases } from "./sheets";
import "./style.css";

const STORAGE_KEY = "hashtag-post-composer.sheet-url";
const root = document.querySelector<HTMLDivElement>("#app");

if (!root) throw new Error("앱을 표시할 영역을 찾지 못했어요.");

let phrases = demoPhrases;
let selectedIndex = 0;
let selectedCampaign = demoPhrases[0].campaign;

root.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="총공 문구 메이커 홈">
        <span class="brand-mark" aria-hidden="true">#</span>
        <span>cheer note</span>
      </a>
      <span class="top-note"><span class="status-dot"></span> 함께 마음을 전해요</span>
    </header>

    <section class="intro">
      <p class="eyebrow">FAN PROJECT · POST COMPOSER</p>
      <h1>오늘의 응원을<br /><span>한 문장으로</span></h1>
      <p class="intro-copy">문구를 고르고 해시태그를 더해 X 글쓰기 화면으로 이어가세요.</p>
    </section>

    <section class="composer-card" aria-labelledby="composer-title">
      <div class="card-heading">
        <div>
          <p class="step-label">01 / WRITE</p>
          <h2 id="composer-title">응원 문구 만들기</h2>
        </div>
        <span class="sparkle" aria-hidden="true">✳</span>
      </div>

      <label class="field-label" for="campaign-select">이벤트</label>
      <select id="campaign-select" class="control"></select>

      <label class="field-label hashtag-label" for="hashtag-input">오늘의 해시태그</label>
      <div class="hashtag-control">
        <span aria-hidden="true">#</span>
        <input id="hashtag-input" class="control" maxlength="100" placeholder="해시태그를 입력하세요" />
      </div>

      <div class="phrase-heading">
        <label class="field-label" for="message-input">문구</label>
        <span id="phrase-count" class="muted"></span>
      </div>
      <div id="phrase-list" class="phrase-list"></div>
      <textarea id="message-input" class="control message-input" rows="4" maxlength="500" placeholder="문구를 직접 입력하거나 위에서 골라 주세요."></textarea>
      <div class="message-footer">
        <span id="source-note" class="source-note">샘플 문구</span>
        <span id="character-count" class="muted">0 / 500</span>
      </div>

      <div class="preview">
        <p class="preview-label">게시 미리보기</p>
        <p id="preview-text" class="preview-text"></p>
      </div>

      <button id="post-button" class="post-button" type="button">
        <span>X에서 이어쓰기</span>
        <span aria-hidden="true">↗</span>
      </button>
      <p class="button-note">X 글쓰기 화면이 열립니다. 내용을 확인한 뒤 직접 게시해 주세요.</p>
      <p id="status-message" class="status-message" role="status" aria-live="polite"></p>
    </section>

    <details class="sheet-settings">
      <summary><span class="sheet-icon" aria-hidden="true">▤</span> 문구 시트 연결 <span class="optional">선택</span></summary>
      <div class="sheet-body">
        <p>웹에 게시된 Google Sheets CSV 주소를 입력하면 이벤트와 문구를 불러옵니다.</p>
        <form id="sheet-form" class="sheet-form">
          <label class="sr-only" for="sheet-url">Google Sheets CSV 주소</label>
          <input id="sheet-url" class="control" type="url" placeholder="https://docs.google.com/spreadsheets/..." />
          <button class="load-button" type="submit">불러오기</button>
        </form>
        <p class="sheet-help">필수 열: <code>hashtag</code>, <code>text</code> · 선택 열: <code>campaign</code>, <code>source</code><br />시트에서 파일 → 공유 → 웹에 게시로 CSV를 공개해 주세요.</p>
      </div>
    </details>

    <footer>문구는 직접 확인하고, 서로를 존중하는 방식으로 참여해 주세요.</footer>
  </main>
`;

const campaignSelect = root.querySelector<HTMLSelectElement>("#campaign-select")!;
const hashtagInput = root.querySelector<HTMLInputElement>("#hashtag-input")!;
const messageInput = root.querySelector<HTMLTextAreaElement>("#message-input")!;
const phraseList = root.querySelector<HTMLDivElement>("#phrase-list")!;
const previewText = root.querySelector<HTMLParagraphElement>("#preview-text")!;
const sourceNote = root.querySelector<HTMLSpanElement>("#source-note")!;
const characterCount = root.querySelector<HTMLSpanElement>("#character-count")!;
const phraseCount = root.querySelector<HTMLSpanElement>("#phrase-count")!;
const statusMessage = root.querySelector<HTMLParagraphElement>("#status-message")!;
const sheetUrlInput = root.querySelector<HTMLInputElement>("#sheet-url")!;
const postButton = root.querySelector<HTMLButtonElement>("#post-button")!;

function setStatus(message: string, isError = false): void {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function getCampaignPhrases(): CampaignPhrase[] {
  return phrases.filter((phrase) => phrase.campaign === selectedCampaign);
}

function renderCampaigns(): void {
  const campaigns = [...new Set(phrases.map((phrase) => phrase.campaign))];
  if (!campaigns.includes(selectedCampaign)) selectedCampaign = campaigns[0] ?? "";

  campaignSelect.replaceChildren(
    ...campaigns.map((campaign) => {
      const option = document.createElement("option");
      option.value = campaign;
      option.textContent = campaign;
      option.selected = campaign === selectedCampaign;
      return option;
    }),
  );

  renderPhrases();
}

function updatePreview(): void {
  const text = messageInput.value.trim();
  const hashtag = hashtagInput.value.trim();
  if (text && hashtag) {
    try {
      previewText.textContent = composePost(text, hashtag);
    } catch {
      previewText.textContent = [text, `#${hashtag.replace(/^#+/, "")}`].join("\n\n");
    }
  } else {
    previewText.textContent = [text, hashtag ? `#${hashtag.replace(/^#+/, "")}` : ""]
      .filter(Boolean)
      .join("\n\n");
  }
  characterCount.textContent = `${messageInput.value.length} / 500`;
}

function renderPhrases(): void {
  const campaignPhrases = getCampaignPhrases();
  phraseCount.textContent = `${campaignPhrases.length}개`;
  phraseList.replaceChildren();

  campaignPhrases.forEach((phrase, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "phrase-option";
    button.setAttribute("aria-pressed", String(index === selectedIndex));

    const text = document.createElement("span");
    text.className = "phrase-text";
    text.textContent = phrase.text;
    button.append(text);

    if (phrase.source) {
      const source = document.createElement("span");
      source.className = "phrase-source";
      source.textContent = phrase.source;
      button.append(source);
    }

    button.addEventListener("click", () => {
      selectedIndex = index;
      messageInput.value = phrase.text;
      sourceNote.textContent = phrase.source ?? "직접 입력한 문구";
      phraseList.querySelectorAll(".phrase-option").forEach((item, itemIndex) => {
        item.setAttribute("aria-pressed", String(itemIndex === index));
      });
      updatePreview();
    });

    phraseList.append(button);
  });

  const firstPhrase = campaignPhrases[selectedIndex];
  if (firstPhrase) {
    messageInput.value = firstPhrase.text;
    sourceNote.textContent = firstPhrase.source ?? "시트 문구";
    hashtagInput.value = firstPhrase.hashtag.replace(/^#+/, "");
  } else {
    messageInput.value = "";
    sourceNote.textContent = "직접 입력한 문구";
  }

  updatePreview();
}

campaignSelect.addEventListener("change", () => {
  selectedCampaign = campaignSelect.value;
  selectedIndex = 0;
  renderPhrases();
});

hashtagInput.addEventListener("input", updatePreview);
messageInput.addEventListener("input", () => {
  sourceNote.textContent = "직접 입력한 문구";
  updatePreview();
});

postButton.addEventListener("click", () => {
  try {
    const post = composePost(messageInput.value, hashtagInput.value);
    window.open(createXIntentUrl(post), "_blank", "noopener,noreferrer");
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
    const loadedPhrases = await fetchPhrases(url);
    phrases = loadedPhrases;
    selectedCampaign = loadedPhrases[0].campaign;
    selectedIndex = 0;
    renderCampaigns();
    try {
      localStorage.setItem(STORAGE_KEY, url);
      setStatus(`${loadedPhrases.length}개의 문구를 불러왔어요.`);
    } catch {
      setStatus(`${loadedPhrases.length}개의 문구를 불러왔어요. 주소는 저장하지 못했어요.`);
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

renderCampaigns();

let savedSheetUrl: string | null = null;
try {
  savedSheetUrl = localStorage.getItem(STORAGE_KEY);
} catch {
  setStatus("브라우저 저장소를 사용할 수 없어 시트 주소를 저장하지 않아요.", true);
}

if (savedSheetUrl) {
  sheetUrlInput.value = savedSheetUrl;
  void fetchPhrases(savedSheetUrl)
    .then((loadedPhrases) => {
      phrases = loadedPhrases;
      selectedCampaign = loadedPhrases[0].campaign;
      selectedIndex = 0;
      renderCampaigns();
      setStatus(`${loadedPhrases.length}개의 문구를 불러왔어요.`);
    })
    .catch(() => {
      setStatus("저장된 시트를 불러오지 못했어요. 주소와 공개 설정을 확인해 주세요.", true);
    });
}
