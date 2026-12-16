import { alarmeExato, conferirAlarmeExato, devePedirAlarmeExato, pedirAlarmeExato } from './alarme-exato';

// Fora do app (o jsdom não é nativo) não há alarme exato: os caminhos do Android só rodam no aparelho.
describe('alarme exato fora do app', () => {
  beforeEach(() => localStorage.clear());

  it('não confere, não pede e fica sem a permissão', async () => {
    expect(await conferirAlarmeExato()).toBe(false);
    expect(devePedirAlarmeExato()).toBe(false);
    expect(alarmeExato()).toBe(false);
  });

  it('pedir só marca que já perguntou, sem abrir nada', async () => {
    expect(await pedirAlarmeExato(true)).toBe(false);
    expect(localStorage.getItem('trainingapp.alarmeExatoPedido')).not.toBeNull();
  });
});
