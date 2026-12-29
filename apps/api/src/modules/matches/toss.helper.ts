import crypto from 'crypto';

export type CoinFace = 'heads' | 'tails';

export function generateServerCoinFace(): CoinFace {
  return (crypto.randomBytes(1)[0] & 1) === 0 ? 'heads' : 'tails';
}

export function generateTossProofCode(mode: 'DIGITAL' | 'PHYSICAL' = 'DIGITAL'): string {
  const hex = crypto.randomBytes(2).toString('hex').toUpperCase();
  return mode === 'PHYSICAL' ? `GRND-${hex}` : `SG-${hex}`;
}

export function computeServerTossResult(params: {
  callingTeam: 'TEAM1' | 'TEAM2';
  callChoice: CoinFace;
  team1Name: string;
  team2Name: string;
  forcedLandedSide?: CoinFace; // test-only injection; never exposed in API body
}): {
  landedSide: CoinFace;
  winnerSide: 'TEAM1' | 'TEAM2';
  tossWinner: string;
  proofCode: string;
} {
  const landedSide = params.forcedLandedSide ?? generateServerCoinFace();
  const winnerSide: 'TEAM1' | 'TEAM2' =
    landedSide === params.callChoice
      ? params.callingTeam
      : params.callingTeam === 'TEAM1'
        ? 'TEAM2'
        : 'TEAM1';
  const tossWinner = winnerSide === 'TEAM1' ? params.team1Name : params.team2Name;
  const proofCode = generateTossProofCode('DIGITAL');
  return { landedSide, winnerSide, tossWinner, proofCode };
}
