import assert from "node:assert/strict";
import test from "node:test";
import { composePost, createXIntentUrl, createXMobileUrl } from "./composer.ts";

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

test("creates an X app deep link on mobile", () => {
  assert.equal(
    createXMobileUrl("응원합니다!\n#함께해요"),
    "twitter://post?message=%EC%9D%91%EC%9B%90%ED%95%A9%EB%8B%88%EB%8B%A4!%0A%23%ED%95%A8%EA%BB%98%ED%95%B4%EC%9A%94",
  );
});
