import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyLudoMove,
  applyLudoRoll,
  createLudoGame,
  getMovableTokenIndices,
  toAbsoluteSquare,
} from './boardGames';

test('Ludo Royal initialise 2 joueurs avec 4 pions à la base et couleurs distinctes', () => {
  const game = createLudoGame([
    { uid: 'u1', name: 'Camille' },
    { uid: 'u2', name: 'Thomas' },
  ]);
  assert.equal(game.players.length, 2);
  assert.equal(game.phase, 'roll');
  assert.deepEqual(game.players[0].tokens, [-1, -1, -1, -1]);
  assert.notEqual(game.players[0].color, game.players[1].color);
});

test('Ludo Royal exige un 6 pour sortir un pion et donne un tour bonus sur un 6', () => {
  const initial = createLudoGame([
    { uid: 'u1', name: 'Camille' },
    { uid: 'u2', name: 'Thomas' },
  ]);
  assert.deepEqual(getMovableTokenIndices(initial.players[0], 3), []);
  const missed = applyLudoRoll(initial, 3);
  assert.equal(missed.turnIndex, 1);
  assert.equal(missed.phase, 'roll');

  const backToP1 = { ...missed, turnIndex: 0 };
  const rolledSix = applyLudoRoll(backToP1, 6);
  assert.equal(rolledSix.phase, 'move');
  const moved = applyLudoMove(rolledSix, 0);
  assert.equal(moved.players[0].tokens[0], 0);
  assert.equal(moved.turnIndex, 0); // Bonus turn for rolling 6
});

test('Ludo Royal gère la capture d’un pion adverse sur case non sécurisée et la victoire', () => {
  const game = createLudoGame([
    { uid: 'u1', name: 'Camille' },
    { uid: 'u2', name: 'Thomas' },
  ]);
  // Player 0 is burgundy (offset 0), Player 1 is gold (offset 26)
  // Put Player 1 token at relPos 1 => abs 27 (non-safe). Put Player 0 token at relPos 25 => abs 25.
  const setup = {
    ...game,
    players: [
      { ...game.players[0], tokens: [25, 57, 57, 57] },
      { ...game.players[1], tokens: [1, -1, -1, -1] },
    ],
    dice: 2,
    phase: 'move' as const,
  };
  assert.equal(toAbsoluteSquare(setup.players[1].color, 1), 27);
  const afterCapture = applyLudoMove(setup, 0);
  assert.equal(afterCapture.players[0].tokens[0], 27);
  assert.equal(afterCapture.players[1].tokens[0], -1);
  assert.equal(afterCapture.turnIndex, 0); // bonus turn for capture

  const winningSetup = {
    ...afterCapture,
    players: [
      { ...afterCapture.players[0], tokens: [55, 57, 57, 57] },
      afterCapture.players[1],
    ],
    dice: 2,
    phase: 'move' as const,
  };
  const won = applyLudoMove(winningSetup, 0);
  assert.equal(won.phase, 'won');
  assert.equal(won.winnerUid, 'u1');
});
