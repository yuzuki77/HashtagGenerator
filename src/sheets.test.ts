import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSheetUrl, parseCsv, parseSheetHashtags } from "./sheets.ts";

test("parses every hashtag column and deduplicates values", () => {
  assert.deepEqual(
    parseSheetHashtags([
      ["해시태그1", "해시태그2"],
      ["#응원", "#함께"],
      ["#응원", "#오늘"],
    ]),
    ["#응원", "#함께", "#오늘"],
  );
});

test("parses hashtags from the first row when columns have no header", () => {
  assert.deepEqual(
    parseSheetHashtags([
      ["#응원", "#함께"],
      ["#오늘", "#기대"],
    ]),
    ["#응원", "#함께", "#오늘", "#기대"],
  );
});

test("parses quoted commas and escaped quotes from a Google Sheets CSV", () => {
  const phrases = parseCsv(
    'campaign,hashtag,text,source\r\n"응원, 이벤트",tag,"그대의 ""빛""을 응원해요.",앨범',
  );

  assert.deepEqual(phrases, [
    {
      campaign: "응원, 이벤트",
      hashtag: "#tag",
      text: '그대의 "빛"을 응원해요.',
      source: "앨범",
    },
  ]);
});

test("keeps line breaks inside quoted cells", () => {
  const phrases = parseCsv('hashtag,text\n#응원,"첫 번째 줄\n두 번째 줄"');

  assert.equal(phrases[0].text, "첫 번째 줄\n두 번째 줄");
});

test("accepts Korean headers and reports missing required columns", () => {
  assert.deepEqual(parseCsv("이벤트,해시태그,문구\n첫 이벤트,#첫날,함께해요")[0], {
    campaign: "첫 이벤트",
    hashtag: "#첫날",
    text: "함께해요",
  });

  assert.throws(() => parseCsv("campaign,text\n이벤트,문구"), /hashtag/);
});

test("converts a Google Sheets edit URL to a CSV export URL", () => {
  assert.equal(
    normalizeSheetUrl("https://docs.google.com/spreadsheets/d/abc123/edit?gid=42"),
    "https://docs.google.com/spreadsheets/d/abc123/export?format=csv&gid=42",
  );
});

test("leaves published CSV URLs unchanged and rejects non-HTTPS URLs", () => {
  const publishedUrl =
    "https://docs.google.com/spreadsheets/d/e/example/pub?output=csv";
  assert.equal(normalizeSheetUrl(publishedUrl), publishedUrl);
  assert.throws(() => normalizeSheetUrl("http://docs.google.com/sheet"), /HTTPS/);
});
