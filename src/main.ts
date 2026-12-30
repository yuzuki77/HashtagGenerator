import { demoPhrases } from "./data";
import { createXIntentUrl, createXMobileUrl } from "./composer";
import { fetchSheetRows, parseSheetHashtags, parseSheetTexts } from "./sheets";
import "./style.css";

const LANGUAGE_STORAGE_KEY = "hashtag-generator.language";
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
type Language = "ko" | "ja" | "en";

const translations = {
  ko: {
    brandAria: "HashtagGenerator 홈",
    topNote: "함께 마음을 전해요",
    h1: "X 해시 총공 제너레이터",
    intro: "문구는 직접 확인하고, 서로를 존중하는 방식으로 참여해 주세요.",
    composerTitle: "응원 문구 만들기",
    hashtagsTitle: "오늘의 해시태그",
    registration: "등록 방식",
    formatted: "포맷으로 등록하기",
    plain: "포맷없이 등록하기",
    hashtagOnly: "해시태그만 등록하기",
    preview: "미리보기",
    refresh: "다른 문구 불러오기",
    post: "X에서 이어쓰기",
    buttonNote: "X 글쓰기 화면이 열립니다. 내용을 확인한 뒤 직접 게시해 주세요.",
    sheetReload: "문구 시트 새로고침",
    sheetReloadNote: "현재 기본 문구 시트를 다시 불러옵니다.",
    optional: "선택",
    sheetDescription: "웹에 게시된 Google Sheets CSV 주소를 입력하면 문구를 불러옵니다.",
    sheetUrlAria: "Google Sheets CSV 주소",
    load: "불러오기",
    loading: "불러오는 중…",
    sheetHelp:
      "필수 열: hashtag, text · 선택 열: campaign, source\n시트에서 파일 → 공유 → 웹에 게시로 CSV를 공개해 주세요.",
    languageLabel: "언어",
    count: "{count}개",
    errors: {
      needHashtag: "해시태그를 입력해 주세요.",
      needTwoHashtags: "포맷으로 등록하려면 해시태그 2개 이상이 필요해요.",
      noPlainPhrase: "일반시트에서 문구를 찾지 못했어요.",
      invalidSheetUrl: "올바른 Google 스프레드시트 주소가 아니에요.",
      missingSheetData: "각 시트에 사용할 문구 또는 해시태그가 없어요.",
      noPreview: "미리보기 문구를 확인해 주세요.",
      checkPhrase: "문구를 확인해 주세요.",
      needSheetUrl: "먼저 Google Sheets 주소를 입력해 주세요.",
      sheetLoaded: "스프레드시트 문구와 해시태그를 불러왔어요.",
      sheetUrlNotSaved: "스프레드시트 문구와 해시태그를 불러왔어요. 주소는 저장하지 못했어요.",
      sheetLoadFailed: "시트를 불러오지 못했어요.",
      sheetLoadDetail: "{message} 시트 공개 설정과 열 이름을 확인해 주세요.",
      storageUnavailable: "브라우저 저장소를 사용할 수 없어 시트 주소를 저장하지 않아요.",
      savedSheetLoadFailed: "저장된 시트를 불러오지 못했어요. 주소와 공개 설정을 확인해 주세요.",
    },
  },
  ja: {
    brandAria: "HashtagGenerator ホーム",
    topNote: "心を届けよう",
    h1: "X ハッシュタグ総攻ジェネレーター",
    intro: "文章はご自身で確認し、互いを尊重する方法で参加してください。",
    composerTitle: "応援メッセージを作成",
    hashtagsTitle: "今日のハッシュタグ",
    registration: "登録方法",
    formatted: "フォーマットで登録",
    plain: "フォーマットなしで登録",
    hashtagOnly: "ハッシュタグのみ登録",
    preview: "プレビュー",
    refresh: "別の文章を読み込む",
    post: "Xで続きを書く",
    buttonNote: "Xの投稿画面が開きます。内容を確認してから投稿してください。",
    sheetReload: "文章シートを再読み込み",
    sheetReloadNote: "現在のデフォルトの文章シートを再読み込みします。",
    optional: "任意",
    sheetDescription: "公開された Google Sheets CSV アドレスを入力すると、文章を読み込みます。",
    sheetUrlAria: "Google Sheets CSV アドレス",
    load: "読み込む",
    loading: "読み込み中…",
    sheetHelp:
      "必須列: hashtag, text · 任意列: campaign, source\nシートでファイル → 共有 → ウェブに公開して CSV を公開してください。",
    languageLabel: "言語",
    count: "{count}件",
    errors: {
      needHashtag: "ハッシュタグを入力してください。",
      needTwoHashtags: "フォーマットで登録するにはハッシュタグを2個以上選択してください。",
      noPlainPhrase: "通常シートから文章を見つけられませんでした。",
      invalidSheetUrl: "有効な Google スプレッドシートのアドレスではありません。",
      missingSheetData: "各シートに使用できる文章またはハッシュタグがありません。",
      noPreview: "プレビューの文章を確認してください。",
      checkPhrase: "文章を確認してください。",
      needSheetUrl: "まず Google Sheets のアドレスを入力してください。",
      sheetLoaded: "スプレッドシートの文章とハッシュタグを読み込みました。",
      sheetUrlNotSaved: "スプレッドシートの文章とハッシュタグを読み込みました。アドレスは保存できませんでした。",
      sheetLoadFailed: "シートを読み込めませんでした。",
      sheetLoadDetail: "{message} シートの公開設定と列名を確認してください。",
      storageUnavailable: "ブラウザのストレージを使用できないため、シートアドレスを保存しません。",
      savedSheetLoadFailed: "保存されたシートを読み込めませんでした。アドレスと公開設定を確認してください。",
    },
  },
  en: {
    brandAria: "HashtagGenerator home",
    topNote: "Share your support",
    h1: "X Hashtag Campaign Generator",
    intro: "Review the message and participate respectfully.",
    composerTitle: "Create a support message",
    hashtagsTitle: "Today's hashtags",
    registration: "Registration method",
    formatted: "Register with a format",
    plain: "Register without a format",
    hashtagOnly: "Register hashtags only",
    preview: "Preview",
    refresh: "Load another message",
    post: "Continue on X",
    buttonNote: "The X composer will open. Review the content before posting.",
    sheetReload: "Reload message sheet",
    sheetReloadNote: "Reload the current default message sheet.",
    optional: "Optional",
    sheetDescription: "Enter a published Google Sheets CSV URL to load messages.",
    sheetUrlAria: "Google Sheets CSV URL",
    load: "Load",
    loading: "Loading…",
    sheetHelp:
      "Required columns: hashtag, text · Optional columns: campaign, source\nIn the sheet, choose File → Share → Publish to the web to publish it as CSV.",
    languageLabel: "Language",
    count: "{count} items",
    errors: {
      needHashtag: "Enter a hashtag.",
      needTwoHashtags: "Select at least two hashtags to register with a format.",
      noPlainPhrase: "No message was found in the plain sheet.",
      invalidSheetUrl: "This is not a valid Google Sheets URL.",
      missingSheetData: "The sheets do not contain messages or hashtags to use.",
      noPreview: "Review the preview message.",
      checkPhrase: "Review the message.",
      needSheetUrl: "Enter a Google Sheets URL first.",
      sheetLoaded: "Loaded messages and hashtags from the spreadsheet.",
      sheetUrlNotSaved: "Loaded messages and hashtags from the spreadsheet, but could not save the URL.",
      sheetLoadFailed: "Could not load the sheet.",
      sheetLoadDetail: "{message} Check the sheet's publishing settings and column names.",
      storageUnavailable: "Browser storage is unavailable, so the sheet URL will not be saved.",
      savedSheetLoadFailed: "Could not load the saved sheet. Check the URL and publishing settings.",
    },
  },
} as const;

let currentLanguage: Language = "ko";

function t(key: string, values: Record<string, string | number> = {}): string {
  const dictionary = translations[currentLanguage] as unknown as Record<string, unknown>;
  const value = key.split(".").reduce<unknown>((result, part) => {
    if (!result || typeof result !== "object") return undefined;
    return (result as Record<string, unknown>)[part];
  }, dictionary);
  if (typeof value !== "string") return key;
  return Object.entries(values).reduce(
    (text, [name, replacement]) => text.replaceAll(`{${name}}`, String(replacement)),
    value,
  );
}

function applyTranslations(): void {
  document.documentElement.lang = currentLanguage;
  root!.querySelectorAll<HTMLElement>("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n!);
  });
  root!.querySelectorAll<HTMLElement>("[data-i18n-placeholder]").forEach((element) => {
    element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder!));
  });
  root!.querySelectorAll<HTMLElement>("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel!));
  });
  hashtagCount.textContent = t("count", { count: hashtagOptions.length });
}

root.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" data-i18n-aria-label="brandAria" aria-label="HashtagGenerator 홈">
        <span class="brand-mark" aria-hidden="true">#</span>
        <span>HashtagGenerator</span>
      </a>
      <span class="top-note"><span class="status-dot"></span><span data-i18n="topNote">함께 마음을 전해요</span></span>
    </header>

    <section class="intro">
      <details class="language-switch">
        <summary class="language-trigger" data-i18n-aria-label="languageLabel" aria-label="언어">
          <span class="language-globe" aria-hidden="true">🌐</span>
        </summary>
        <div class="language-menu">
          <button type="button" class="language-option" data-language="ko" aria-label="한국어" title="한국어">
            <svg viewBox="0 0 24 16" aria-hidden="true">
              <rect width="24" height="16" fill="#fff" />
              <circle cx="12" cy="8" r="4" fill="#cd2e3a" />
              <path d="M12 4a4 4 0 0 1 0 8 2 2 0 0 1 0-4 2 2 0 0 0 0-4Z" fill="#0047a0" />
              <g stroke="#222" stroke-width=".8">
                <path d="M4 3h4M4 4h4M4 5h4M16 11h4M16 12h4M16 13h4" />
              </g>
            </svg>
          </button>
          <button type="button" class="language-option" data-language="ja" aria-label="日本語" title="日本語">
            <svg viewBox="0 0 24 16" aria-hidden="true">
              <rect width="24" height="16" fill="#fff" />
              <circle cx="12" cy="8" r="4" fill="#bc002d" />
            </svg>
          </button>
          <button type="button" class="language-option" data-language="en" aria-label="English" title="English">
            <svg viewBox="0 0 24 16" aria-hidden="true">
              <rect width="24" height="16" fill="#fff" />
              <g fill="#b22234">
                <rect width="24" height="1.23" y="0" />
                <rect width="24" height="1.23" y="2.46" />
                <rect width="24" height="1.23" y="4.92" />
                <rect width="24" height="1.23" y="7.38" />
                <rect width="24" height="1.23" y="9.84" />
                <rect width="24" height="1.23" y="12.3" />
                <rect width="24" height="1.23" y="14.76" />
              </g>
              <rect width="10" height="8.61" fill="#3c3b6e" />
              <g fill="#fff">
                <circle cx="1.5" cy="1.4" r=".42" /><circle cx="4" cy="1.4" r=".42" /><circle cx="6.5" cy="1.4" r=".42" /><circle cx="9" cy="1.4" r=".42" />
                <circle cx="2.75" cy="3" r=".42" /><circle cx="5.25" cy="3" r=".42" /><circle cx="7.75" cy="3" r=".42" />
                <circle cx="1.5" cy="4.6" r=".42" /><circle cx="4" cy="4.6" r=".42" /><circle cx="6.5" cy="4.6" r=".42" /><circle cx="9" cy="4.6" r=".42" />
                <circle cx="2.75" cy="6.2" r=".42" /><circle cx="5.25" cy="6.2" r=".42" /><circle cx="7.75" cy="6.2" r=".42" />
              </g>
            </svg>
          </button>
        </div>
      </details>
      <p class="eyebrow">FAN PROJECT · POST COMPOSER</p>
      <h1><span data-i18n="h1">X 해시 총공 제너레이터</span></h1>
      <p class="intro-copy" data-i18n="intro">문구는 직접 확인하고, 서로를 존중하는 방식으로 참여해 주세요.</p>
    </section>

    <section class="composer-card" aria-labelledby="composer-title">
      <div class="card-heading">
        <div>
          <p class="step-label">01 / WRITE</p>
          <h2 id="composer-title" data-i18n="composerTitle">응원 문구 만들기</h2>
        </div>
        <span class="sparkle" aria-hidden="true">✳</span>
      </div>

      <div class="hashtag-heading">
        <span class="field-label" data-i18n="hashtagsTitle">오늘의 해시태그</span>
        <span id="hashtag-count" class="muted"></span>
      </div>
      <div id="hashtag-list" class="hashtag-list"></div>

      <fieldset class="format-options">
        <legend class="field-label" data-i18n="registration">등록 방식</legend>
        <label class="format-option">
          <input type="radio" name="post-format" value="formatted" />
          <span data-i18n="formatted">포맷으로 등록하기</span>
        </label>
        <label class="format-option">
          <input type="radio" name="post-format" value="plain" />
          <span data-i18n="plain">포맷없이 등록하기</span>
        </label>
        <label class="format-option">
          <input type="radio" name="post-format" value="hashtag-only" checked />
          <span data-i18n="hashtagOnly">해시태그만 등록하기</span>
        </label>
      </fieldset>

      <div class="preview">
        <p class="preview-label" data-i18n="preview">미리보기</p>
        <p id="preview-text" class="preview-text"></p>
      </div>

      <div class="post-actions">
        <button id="refresh-button" class="refresh-button" type="button">
          <span aria-hidden="true">↻</span>
          <span data-i18n="refresh">다른 문구 불러오기</span>
        </button>
        <button id="post-button" class="post-button" type="button">
          <span data-i18n="post">X에서 이어쓰기</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
      <p class="button-note" data-i18n="buttonNote">X 글쓰기 화면이 열립니다. 내용을 확인한 뒤 직접 게시해 주세요.</p>
      <p id="status-message" class="status-message" role="status" aria-live="polite"></p>
    </section>

    <div class="sheet-settings">
      <button id="sheet-reload-button" class="sheet-reload-button" type="button">
        <span aria-hidden="true">↻</span>
        <span data-i18n="sheetReload">문구 시트 새로고침</span>
      </button>
      <p data-i18n="sheetReloadNote">현재 기본 문구 시트를 다시 불러옵니다.</p>
    </div>

    <footer>SARR</footer>
  </main>
`;

const hashtagList = root.querySelector<HTMLDivElement>("#hashtag-list")!;
const hashtagCount = root.querySelector<HTMLSpanElement>("#hashtag-count")!;
const previewText = root.querySelector<HTMLParagraphElement>("#preview-text")!;
const statusMessage = root.querySelector<HTMLParagraphElement>("#status-message")!;
const postButton = root.querySelector<HTMLButtonElement>("#post-button")!;
const refreshButton = root.querySelector<HTMLButtonElement>("#refresh-button")!;
const sheetReloadButton = root.querySelector<HTMLButtonElement>("#sheet-reload-button")!;
const languageSwitch = root.querySelector<HTMLDetailsElement>(".language-switch")!;
const languageOptions = [...root.querySelectorAll<HTMLButtonElement>("[data-language]")];
const formatInputs = [...root.querySelectorAll<HTMLInputElement>('input[name="post-format"]')];

languageOptions.forEach((option) => {
  option.addEventListener("click", () => {
    currentLanguage = option.dataset.language as Language;
    languageSwitch.open = false;
    languageOptions.forEach((item) => item.classList.toggle("active", item === option));
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, currentLanguage);
    } catch {
      // The selected language still applies for the current page session.
    }
    applyTranslations();
  });
});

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
  if (!match) throw new Error(t("errors.invalidSheetUrl"));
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
    throw new Error(t("errors.missingSheetData"));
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
  if (!hashtags.length) throw new Error(t("errors.needHashtag"));

  const format = getSelectedFormat();
  if (format === "hashtag-only") return hashtags.join("\n");
  if (format === "formatted") {
    if (hashtags.length < 2) throw new Error(t("errors.needTwoHashtags"));
    const lines: string[] = [];
    const length = Math.max(selectedPhrases.length, hashtags.length);
    for (let index = 0; index < length; index += 1) {
      if (selectedPhrases[index]) lines.push(selectedPhrases[index]);
      if (hashtags[index]) lines.push(hashtags[index]);
    }
    return lines.join("\n");
  }

  const text = selectedPhrases[0] ?? "";
  if (!text) throw new Error(t("errors.noPlainPhrase"));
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
  updateFormatAvailability();
  updatePreview();
}

function renderHashtags(): void {
  hashtagCount.textContent = t("count", { count: hashtagOptions.length });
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
    if (!post) throw new Error(t("errors.noPreview"));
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
    setStatus(error instanceof Error ? error.message : t("errors.checkPhrase"), true);
  }
});

sheetReloadButton.addEventListener("click", async () => {
  sheetReloadButton.disabled = true;
  sheetReloadButton.textContent = t("loading");
  setStatus("");

  try {
    await loadSpreadsheet(DEFAULT_SHEET_URL);
    setStatus(t("errors.sheetLoaded"));
  } catch (error) {
    setStatus(
      error instanceof Error
        ? t("errors.sheetLoadDetail", { message: error.message })
        : t("errors.sheetLoadFailed"),
      true,
    );
  } finally {
    sheetReloadButton.disabled = false;
    sheetReloadButton.innerHTML =
      '<span aria-hidden="true">↻</span><span data-i18n="sheetReload"></span>';
    applyTranslations();
  }
});

try {
  const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (savedLanguage === "ko" || savedLanguage === "ja" || savedLanguage === "en") {
    currentLanguage = savedLanguage;
  }
} catch {
  // The default language remains in effect.
}
languageOptions.forEach((option) =>
  option.classList.toggle("active", option.dataset.language === currentLanguage),
);
applyTranslations();

renderHashtags();
refreshSelectedPhrases();
renderPhrases();

void loadSpreadsheet(DEFAULT_SHEET_URL)
    .then(() => {
      setStatus(t("errors.sheetLoaded"));
    })
    .catch(() => {
      setStatus(t("errors.savedSheetLoadFailed"), true);
    });
