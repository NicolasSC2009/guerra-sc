import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity";
import { simpleHash } from "../Util";
import { translateText } from "../../client/Utils";

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 27;

// GUERRA SC: aceita letras acentuadas (Latin-1), apostrofo e hifen.
const validPattern =
  /^[a-zA-Z0-9_\[\] \u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF'\-🐈🍀]+$/u;

const shadowNames = [
  "NicePeopleOnly",
  "BeKindPlz",
  "LearningManners",
  "StayClassy",
  "BeNicer",
  "NeedHugs",
  "MakeFriends",
];

export function fixProfaneUsername(username: string): string {
  if (isProfaneUsername(username)) {
    return shadowNames[simpleHash(username) % shadowNames.length];
  }
  return username;
}

export function isProfaneUsername(username: string): boolean {
  return matcher.hasMatch(username) || username.toLowerCase().includes("nig");
}

export function validateUsername(username: string): {
  isValid: boolean;
  error?: string;
} {
  if (typeof username !== "string") {
    return { isValid: false, error: translateText("username.not_string") };
  }

  if (username.length < MIN_USERNAME_LENGTH) {
    return {
      isValid: false,
      error: translateText("username.too_short", {
        min: MIN_USERNAME_LENGTH,
      }),
    };
  }

  if (username.length > MAX_USERNAME_LENGTH) {
    return {
      isValid: false,
      error: translateText("username.too_long", {
        max: MAX_USERNAME_LENGTH,
      }),
    };
  }

  if (!validPattern.test(username)) {
    return {
      isValid: false,
      error: translateText("username.invalid_chars", {
        max: MAX_USERNAME_LENGTH,
      }),
    };
  }

  // All checks passed
  return { isValid: true };
}

export function sanitizeUsername(
  str: string,
  maxLength: number = MAX_USERNAME_LENGTH,
): string {
  const sanitized = str
    .replace(
      /[^a-zA-Z0-9_\[\] \u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF'\-🐈🍀]/gu,
      "",
    )
    .slice(0, maxLength);
  return sanitized.padEnd(MIN_USERNAME_LENGTH, "x");
}
