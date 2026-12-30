export function composePost(text: string, hashtag: string): string {
  const cleanText = text.trim();
  const cleanHashtag = hashtag.trim();

  if (!cleanText) throw new Error("게시할 문구를 입력해 주세요.");
  if (!cleanHashtag) throw new Error("해시태그를 입력해 주세요.");

  const hashtagBody = cleanHashtag.replace(/^#+/, "");
  if (!hashtagBody) throw new Error("해시태그를 입력해 주세요.");
  if (/\s/.test(hashtagBody)) {
    throw new Error("해시태그에는 공백을 넣을 수 없어요.");
  }

  const normalizedHashtag = `#${hashtagBody}`;
  const alreadyIncluded = cleanText
    .split(/\s+/)
    .some((word) => word === normalizedHashtag);

  return alreadyIncluded
    ? cleanText
    : `${cleanText}\n\n${normalizedHashtag}`;
}

export function createXIntentUrl(text: string): string {
  const url = new URL("https://twitter.com/intent/tweet");
  url.searchParams.set("text", text);
  return url.toString();
}

export function createXMobileUrl(text: string): string {
  return `twitter://post?message=${encodeURIComponent(text)}`;
}
