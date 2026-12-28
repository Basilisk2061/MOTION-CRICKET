export function wicketCelebrationDelay(result: string | null) {
  if (result === 'BOWLED') return 0
  if (result === 'CAUGHT' || result === 'CAUGHT BEHIND') return .55
  return null
}

export const WICKET_CINEMATIC_MS = 2450
export function hasWicketCinematic(result: string | null) {
  return result === 'BOWLED' || result === 'CAUGHT'
}
