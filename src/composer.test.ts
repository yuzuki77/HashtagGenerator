import assert from "node:assert/strict";
import test from "node:test";
import { composePost, createXIntentUrl } from "./composer.ts";

test("adds the campaign hashtag once", () => {
  assert.equal(composePost("응원합니다!", "#함께해요"), "응원합니다!\n\n#함께해요");
  assert.equal(composePost("응원합니다! #함께해요", "#함께해요"), "응원합니다! #함께해요");
});

test("requires both text and hashtag", () => {
  assert.throws(() => composePost("", "#함께해요"), /문구를 입력/);
  assert.throws(() => composePost("응원합니다!", ""), /해시태그를 입력/);
  assert.throws(() => composePost("응원합니다!", "#함께 해요"), /공백/);
});

test("encodes the prepared post in an X compose URL", () => {
  const url = new URL(createXIntentUrl("응원합니다!\n\n#함께해요"));

  assert.equal(url.origin, "https://twitter.com");
  assert.equal(url.pathname, "/intent/tweet");
  assert.equal(url.searchParams.get("text"), "응원합니다!\n\n#함께해요");
});
