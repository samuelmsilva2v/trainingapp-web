import { criarFila } from './integracao-android';

const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('fila do aviso de descanso', () => {
  it('cancelar logo depois de agendar roda depois do agendamento: o aviso não sobra com o treino encerrado', async () => {
    const naFila = criarFila();
    const chamadas: string[] = [];
    // Agendar = cancelar o anterior (demora) e agendar; o cancelamento do fim do treino chega no meio.
    const agendado = naFila(async () => {
      await esperar(5);
      chamadas.push('cancel');
      chamadas.push('schedule');
    });
    const cancelado = naFila(async () => {
      chamadas.push('cancel');
    });
    await Promise.all([agendado, cancelado]);

    expect(chamadas).toEqual(['cancel', 'schedule', 'cancel']);
  });

  it('uma operação que falha não trava as seguintes', async () => {
    const naFila = criarFila();
    const chamadas: string[] = [];
    void naFila(async () => {
      throw new Error('plugin');
    });
    await naFila(async () => {
      chamadas.push('depois');
    });
    expect(chamadas).toEqual(['depois']);
  });
});
