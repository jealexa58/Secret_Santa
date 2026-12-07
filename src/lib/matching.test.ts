import { describe, expect, it } from 'vitest';
import { generateSecretSantaAssignments } from './matching';

describe('generateSecretSantaAssignments', () => {
  it('assigns every participant a valid unique receiver and never assigns self', () => {
    const participants = [
      { id: '1', household: 'Casa A' },
      { id: '2', household: 'Casa A' },
      { id: '3', household: 'Casa B' },
      { id: '4', household: 'Casa B' },
      { id: '5', household: 'Casa C' },
    ];

    const result = generateSecretSantaAssignments(participants, [], true);
    expect(result).toHaveLength(participants.length);

    const givers = new Set(result.map((r) => r.giver_id));
    const receivers = new Set(result.map((r) => r.receiver_id));
    expect(givers.size).toBe(participants.length);
    expect(receivers.size).toBe(participants.length);

    const byId = new Map(participants.map((p) => [p.id, p]));
    for (const pair of result) {
      expect(pair.giver_id).not.toBe(pair.receiver_id);
      const giver = byId.get(pair.giver_id)!;
      const receiver = byId.get(pair.receiver_id)!;
      expect(giver.household).not.toBe(receiver.household);
    }
  });

  it('respects explicit custom exclusions', () => {
    const participants = [
      { id: 'a', household: '' },
      { id: 'b', household: '' },
      { id: 'c', household: '' },
      { id: 'd', household: '' },
    ];
    const exclusions = [
      { giver_id: 'a', excluded_receiver_id: 'b' },
      { giver_id: 'b', excluded_receiver_id: 'a' },
      { giver_id: 'c', excluded_receiver_id: 'd' },
      { giver_id: 'd', excluded_receiver_id: 'c' },
    ];

    for (let run = 0; run < 20; run++) {
      const result = generateSecretSantaAssignments(participants, exclusions, false);
      expect(result).toHaveLength(4);
      for (const pair of result) {
        expect(pair.giver_id).not.toBe(pair.receiver_id);
        const forbidden = exclusions.some(
          (e) => e.giver_id === pair.giver_id && e.excluded_receiver_id === pair.receiver_id
        );
        expect(forbidden).toBe(false);
      }
    }
  });

  it('throws a clear Spanish error when rules make matching impossible', () => {
    const participants = [
      { id: '1', household: 'Misma Casa' },
      { id: '2', household: 'Misma Casa' },
      { id: '3', household: 'Misma Casa' },
    ];

    expect(() => generateSecretSantaAssignments(participants, [], true)).toThrow(
      /No fue posible completar el sorteo/
    );
  });

  it('throws when fewer than 2 participants', () => {
    expect(() =>
      generateSecretSantaAssignments([{ id: '1', household: '' }], [], true)
    ).toThrow(/al menos 2 participantes/);
  });
});
