export interface CampaignPhrase {
  campaign: string;
  hashtag: string;
  text: string;
  source?: string;
}

export const demoPhrases: CampaignPhrase[] = [
  {
    campaign: "샘플 이벤트",
    hashtag: "#오늘도함께",
    text: "오늘의 마음이 오래도록 반짝이길 바라며, 언제나 같은 자리에서 응원할게요.",
    source: "샘플 문구",
  },
  {
    campaign: "샘플 이벤트",
    hashtag: "#오늘도함께",
    text: "함께 쌓아온 모든 순간이 더 큰 내일의 노래가 되기를!",
    source: "샘플 문구",
  },
  {
    campaign: "샘플 이벤트",
    hashtag: "#오늘도함께",
    text: "멀리 있어도 같은 마음으로, 오늘도 너의 빛을 응원해.",
    source: "샘플 문구",
  },
];
