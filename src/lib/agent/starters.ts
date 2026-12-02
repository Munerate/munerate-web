/** Shared by the browser and the server; kept apart from the system prompt so that never ships to the browser. */
export const STARTERS = ["What does Munerate do?", "Who holds the money?", "Is PodTorrent paying out yet?"] as const;

export const MAX_QUESTION_CHARS = 600;
