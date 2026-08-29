export type MemeLabel =
  | "smile"
  | "surprise"
  | "sad"
  | "angry"
  | "thumbs_up"
  | "wave"
  | "hands_up"
  | "facepalm";

export type MemeEntry = {
  id: string;
  label?: MemeLabel;
  displayName: string;
  gifUrl: string;
  tags?: string[];
};

/**
 * Auto-detect reactions (MediaPipe labels).
 * GIFs lean Instagram / viral meme vibes via Giphy CDN.
 */
export const MEME_CATALOG: MemeEntry[] = [
  {
    id: "smile",
    label: "smile",
    displayName: "Leo laugh",
    gifUrl: "https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif",
    tags: ["smile", "laugh", "happy", "instagram"],
  },
  {
    id: "surprise",
    label: "surprise",
    displayName: "Shocked Pikachu",
    gifUrl: "https://media.giphy.com/media/6nEngy8W8oNydmS8Tg/giphy.gif",
    tags: ["shock", "surprise", "pikachu", "instagram"],
  },
  {
    id: "sad",
    label: "sad",
    displayName: "Cry cat",
    gifUrl: "https://media.giphy.com/media/d2lcHJTG5Tscg/giphy.gif",
    tags: ["sad", "cry", "instagram"],
  },
  {
    id: "angry",
    label: "angry",
    displayName: "Rage comic",
    gifUrl: "https://media.giphy.com/media/11tTNkNy1SdXGg/giphy.gif",
    tags: ["angry", "rage", "instagram"],
  },
  {
    id: "thumbs_up",
    label: "thumbs_up",
    displayName: "Thumbs up",
    gifUrl: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
    tags: ["thumbs", "ok", "approve", "instagram"],
  },
  {
    id: "wave",
    label: "wave",
    displayName: "Hello there",
    gifUrl: "https://media.giphy.com/media/3oEjI6SIIHBdRxXI40/giphy.gif",
    tags: ["wave", "hello", "hi", "instagram"],
  },
  {
    id: "hands_up",
    label: "hands_up",
    displayName: "Celebration",
    gifUrl: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
    tags: ["hands", "win", "celebrate", "instagram"],
  },
  {
    id: "facepalm",
    label: "facepalm",
    displayName: "Facepalm",
    gifUrl: "https://media.giphy.com/media/3o6Zt4HU9uwXmXSAuI/giphy.gif",
    tags: ["facepalm", "fail", "instagram"],
  },
];

/**
 * Searchable Instagram-style viral meme pack (works offline / without API key).
 */
export const INSTAGRAM_MEME_PACK: MemeEntry[] = [
  ...MEME_CATALOG,
  {
    id: "ig-this-is-fine",
    displayName: "This is fine",
    gifUrl: "https://media.giphy.com/media/NTur7XlVDUdqM/giphy.gif",
    tags: ["fine", "fire", "dog", "instagram", "meme"],
  },
  {
    id: "ig-woman-cat",
    displayName: "Woman yelling at cat",
    gifUrl: "https://media.giphy.com/media/fXnRObM8Q0RkOmR5nf/giphy.gif",
    tags: ["cat", "yelling", "argument", "instagram", "meme"],
  },
  {
    id: "ig-drake",
    displayName: "Drake no / yes",
    gifUrl: "https://media.giphy.com/media/3o7TKMt1VVNkHV2PaE/giphy.gif",
    tags: ["drake", "hotline", "instagram", "meme"],
  },
  {
    id: "ig-distracted",
    displayName: "Distracted boyfriend",
    gifUrl: "https://media.giphy.com/media/3oEduN9qTqod2xWRag/giphy.gif",
    tags: ["distracted", "boyfriend", "instagram", "meme"],
  },
  {
    id: "ig-elmo-fire",
    displayName: "Elmo fire",
    gifUrl: "https://media.giphy.com/media/l41lGvinEgARjB1fW/giphy.gif",
    tags: ["elmo", "fire", "chaos", "instagram", "meme"],
  },
  {
    id: "ig-spongebob",
    displayName: "Mocking SpongeBob",
    gifUrl: "https://media.giphy.com/media/3oriO0OEd9QIDdllqo/giphy.gif",
    tags: ["spongebob", "mock", "instagram", "meme"],
  },
  {
    id: "ig-homer",
    displayName: "Homer disappear",
    gifUrl: "https://media.giphy.com/media/l2SpQRpGwE5Dzt8Bi/giphy.gif",
    tags: ["homer", "leave", "bye", "instagram", "meme"],
  },
  {
    id: "ig-michael-scott",
    displayName: "No God please no",
    gifUrl: "https://media.giphy.com/media/8QExk6u6oNRdcOmDbu/giphy.gif",
    tags: ["office", "no", "michael", "instagram", "meme"],
  },
  {
    id: "ig-john-cena",
    displayName: "Are you sure?",
    gifUrl: "https://media.giphy.com/media/3oz8xZvvOZRmKay4xy/giphy.gif",
    tags: ["sure", "john", "cena", "instagram", "meme"],
  },
  {
    id: "ig-patrick",
    displayName: "Patrick confused",
    gifUrl: "https://media.giphy.com/media/3o7btPCcdNniyf0UpO/giphy.gif",
    tags: ["patrick", "confused", "instagram", "meme"],
  },
  {
    id: "ig-kermit",
    displayName: "Evil Kermit",
    gifUrl: "https://media.giphy.com/media/3o7TKMt1VVNkHV2PaE/giphy.gif",
    tags: ["kermit", "evil", "temptation", "instagram", "meme"],
  },
  {
    id: "ig-crying-jordan",
    displayName: "Crying Jordan",
    gifUrl: "https://media.giphy.com/media/l3q2K5i2Y5k3O/giphy.gif",
    tags: ["jordan", "cry", "fail", "instagram", "meme"],
  },
  {
    id: "ig-success-kid",
    displayName: "Success kid",
    gifUrl: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
    tags: ["success", "win", "kid", "instagram", "meme"],
  },
  {
    id: "ig-side-eye",
    displayName: "Side eye",
    gifUrl: "https://media.giphy.com/media/l0Iy5fjHyNEcK4Qww/giphy.gif",
    tags: ["sideeye", "sus", "judging", "instagram", "meme"],
  },
  {
    id: "ig-mind-blown",
    displayName: "Mind blown",
    gifUrl: "https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif",
    tags: ["mind", "blown", "wow", "instagram", "meme"],
  },
  {
    id: "ig-deal-with-it",
    displayName: "Deal with it",
    gifUrl: "https://media.giphy.com/media/5VKbvrjxpVJCM/giphy.gif",
    tags: ["deal", "cool", "sunglasses", "instagram", "meme"],
  },
  {
    id: "ig-awkward",
    displayName: "Awkward look",
    gifUrl: "https://media.giphy.com/media/fXnRObM8Q0RkOmR5nf/giphy.gif",
    tags: ["awkward", "look", "instagram", "meme"],
  },
  {
    id: "ig-clap",
    displayName: "Slow clap",
    gifUrl: "https://media.giphy.com/media/l0MYGb1LuZ3n7dRnO/giphy.gif",
    tags: ["clap", "slow", "respect", "instagram", "meme"],
  },
  {
    id: "ig-dab",
    displayName: "Dab",
    gifUrl: "https://media.giphy.com/media/3o7TKMXgFw8C0Z0qG8/giphy.gif",
    tags: ["dab", "dance", "instagram", "meme"],
  },
  {
    id: "ig-shrug",
    displayName: "Shrug",
    gifUrl: "https://media.giphy.com/media/26BRrSvJUa0crqw4E/giphy.gif",
    tags: ["shrug", "idk", "instagram", "meme"],
  },
];

const BY_ID = new Map(
  [...INSTAGRAM_MEME_PACK, ...MEME_CATALOG].map((entry) => [entry.id, entry]),
);

const BY_LABEL = new Map(
  MEME_CATALOG.filter((entry) => entry.label).map((entry) => [
    entry.label as MemeLabel,
    entry,
  ]),
);

export function getMemeById(id: string): MemeEntry | null {
  return BY_ID.get(id) ?? null;
}

export function getMemeForLabel(label: MemeLabel): MemeEntry | null {
  return BY_LABEL.get(label) ?? null;
}

export function isMemeLabel(value: string): value is MemeLabel {
  return BY_LABEL.has(value as MemeLabel);
}

export function searchLocalMemes(query: string, limit = 24): MemeEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return INSTAGRAM_MEME_PACK.slice(0, limit);
  }

  return INSTAGRAM_MEME_PACK.filter((entry) => {
    const haystack = [
      entry.displayName,
      entry.id,
      ...(entry.tags ?? []),
      entry.label ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  }).slice(0, limit);
}
