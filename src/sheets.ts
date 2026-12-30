import type { CampaignPhrase } from "./data";

function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];

    if (character === '"') {
      if (quoted && csv[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      cells.push(cell.trim());
      if (cells.some((value) => value.length > 0)) rows.push(cells);
      cells = [];
      cell = "";
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
    } else {
      cell += character;
    }
  }

  cells.push(cell.trim());
  if (cells.some((value) => value.length > 0)) rows.push(cells);
  if (quoted) throw new Error("CSV에 닫히지 않은 따옴표가 있어요.");
  return rows;
}

export async function fetchSheetRows(csvUrl: string): Promise<string[][]> {
  const response = await fetch(normalizeSheetUrl(csvUrl));
  if (!response.ok) {
    throw new Error(`시트를 불러오지 못했어요 (HTTP ${response.status}).`);
  }

  return parseCsvRows((await response.text()).replace(/^\uFEFF/, ""));
}

export function parseSheetTexts(rows: string[][]): string[] {
  if (rows.length === 0) return [];

  const headers = rows[0].map((header) => header.toLocaleLowerCase().trim());
  const textIndex = headers.findIndex((header) =>
    ["text", "phrase", "message", "문구", "가사", "내용"].includes(header),
  );
  const hashtagIndex = headers.findIndex((header) =>
    ["hashtag", "tag", "해시태그", "태그"].includes(header),
  );
  const index = textIndex >= 0 ? textIndex : hashtagIndex >= 0 ? hashtagIndex : 0;

  return rows
    .slice(1)
    .map((row) => (row[index] ?? "").trim())
    .filter(Boolean);
}

export function parseSheetHashtags(rows: string[][]): string[] {
  if (rows.length === 0) return [];

  const headers = rows[0].map((header) => header.toLocaleLowerCase().trim());
  const hashtagIndexes = headers
    .map((header, index) =>
      ["hashtag", "tag", "해시태그", "태그"].some((name) => header.includes(name))
        ? index
        : -1,
    )
    .filter((index) => index >= 0);

  const rowsToParse = hashtagIndexes.length > 0
    ? rows.slice(1).flatMap((row) => hashtagIndexes.map((index) => row[index]))
    : rows.flatMap((row) => row);

  const values = rowsToParse
    .flatMap((value) => (value ?? "").split(/[,\n\r]+/))
    .map((value) => value.trim())
    .filter(Boolean);

  return [...new Set(values)];
}

export function parseCsv(csv: string): CampaignPhrase[] {
  const rows = parseCsvRows(csv.replace(/^\uFEFF/, ""));

  if (rows.length < 2) {
    throw new Error("문구가 들어 있는 CSV 행을 찾지 못했어요.");
  }

  const headers = rows[0].map((header) => header.toLocaleLowerCase());
  const findColumn = (...names: string[]) =>
    headers.findIndex((header) => names.includes(header));
  const campaignIndex = findColumn("campaign", "event", "이벤트", "캠페인");
  const hashtagIndex = findColumn("hashtag", "tag", "해시태그");
  const textIndex = findColumn("text", "phrase", "message", "문구", "가사");
  const sourceIndex = findColumn("source", "출처", "곡명");

  if (hashtagIndex < 0 || textIndex < 0) {
    throw new Error(
      "CSV 첫 행에 hashtag(해시태그)와 text(문구) 열이 필요해요.",
    );
  }

  const phrases = rows.slice(1).flatMap((row) => {
    const hashtag = row[hashtagIndex] ?? "";
    const text = row[textIndex] ?? "";

    if (!hashtag || !text) return [];

    return [
      {
        campaign:
          (campaignIndex >= 0 ? row[campaignIndex] : "") || "내 이벤트",
        hashtag: hashtag.startsWith("#") ? hashtag : `#${hashtag}`,
        text,
        ...(sourceIndex >= 0 && row[sourceIndex]
          ? { source: row[sourceIndex] }
          : {}),
      },
    ];
  });

  if (phrases.length === 0) {
    throw new Error("해시태그와 문구가 모두 입력된 행이 없어요.");
  }

  return phrases;
}

export function normalizeSheetUrl(input: string): string {
  const url = new URL(input);
  if (url.protocol !== "https:") {
    throw new Error("Google Sheets 주소는 HTTPS 링크를 사용해 주세요.");
  }

  if (url.hostname !== "docs.google.com") return input;

  if (url.pathname.endsWith("/pub") || url.searchParams.has("output")) {
    if (url.searchParams.has("gid")) return input;
    url.searchParams.set("gid", "0");
    url.searchParams.set("single", "true");
    url.searchParams.set("output", "csv");
    return url.toString();
  }

  const match = url.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (!match) return input;

  const gid = url.searchParams.get("gid") ?? "0";
  return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv&gid=${encodeURIComponent(gid)}`;
}

export async function fetchPhrases(csvUrl: string): Promise<CampaignPhrase[]> {
  const rows = await fetchSheetRows(csvUrl);
  return parseCsv(rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n"));
}
