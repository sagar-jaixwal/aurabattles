export const routes = {
  home: "/",
  login: "/login",
  signup: "/signup",
  authCallback: "/auth/callback",
  profile: "/profile",
  lobby: "/lobby",
  matches: "/match",
  match: (roomId: string) => `/match/${roomId}` as const,
  resultsHome: "/results",
  results: (roomId: string) => `/results/${roomId}` as const,
} as const;
