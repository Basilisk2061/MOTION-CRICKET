export function wicketCelebrationDelay(result: string | null) {
  if (result === 'BOWLED') return 0
  if (result === 'CAUGHT' || result === 'CAUGHT BEHIND') return .55
  return null
}
