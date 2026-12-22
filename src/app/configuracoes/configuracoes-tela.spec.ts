import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PerfilApi } from '../core/api/api';
import { Perfil } from '../core/api/modelos';
import { lerTema } from '../core/tema';
import { tutoriaisVistos, marcarVisto } from '../core/tutorial';
import { lerLembrete } from '../core/android/lembrete';
import { ConfiguracoesTela } from './configuracoes-tela';
import { OpcoesTreino } from './opcoes-treino';

describe('ConfiguracoesTela', () => {
  let navigate: ReturnType<typeof vi.spyOn>;
  const escolherTema = vi.fn(() => of(undefined));
  const atualizar = vi.fn((p: Partial<Perfil>) => of({ nome: 'Ana', email: 'a@t.com', temSenha: true, lembretePesoDias: null, ...p }));

  function abrir(perfil: Partial<Perfil> = {}) {
    localStorage.clear();
    atualizar.mockClear();
    const obter = () => of({ nome: 'Ana', email: 'a@t.com', temSenha: true, lembretePesoDias: null, ...perfil });
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: PerfilApi, useValue: { obter, atualizar, escolherTema } }] });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ConfiguracoesTela);
    fixture.detectChanges();
    const opcoes = fixture.debugElement.query(e => e.componentInstance instanceof OpcoesTreino).componentInstance;
    return { fixture, tela: fixture.componentInstance as unknown as { voltar(): void }, opcoes: opcoes as { mudarHora(h: string): void } };
  }

  it('mostra o passo da carga e salvar no plano', () => {
    const texto = (abrir().fixture.nativeElement as HTMLElement).textContent!;
    expect(texto).toContain('Passo da carga');
    expect(texto).toContain('Salvar mudanças do treino no plano');
  });

  it('na web não mostra o lembrete de treino, que é só do app', () => {
    const { fixture } = abrir();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Lembrete de treino');
  });

  it('horário do lembrete: guarda "HH:MM" e ignora o que não for horário', () => {
    const { opcoes } = abrir();
    opcoes.mudarHora('06:45');
    expect(lerLembrete().hora).toBe('06:45');
    opcoes.mudarHora('');
    expect(lerLembrete().hora).toBe('06:45');
  });

  const card = (el: HTMLElement, rotulo: string) => el.querySelector<HTMLElement>(`[aria-label="${rotulo}"]`);

  it('os grupos vêm na ordem combinada, e Conta é um link para a tela dela', () => {
    const el = abrir().fixture.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('section.card')].map(s => s.getAttribute('aria-label')))
      .toEqual(['Aparência', 'Treino', 'Notificações', 'Conta', 'Ajuda e sobre']);
    expect(card(el, 'Conta')!.querySelector('a')!.getAttribute('href')).toBe('/configuracoes/conta');
  });

  it('o tema grava no aparelho e na conta', () => {
    const { fixture } = abrir();
    const opcoes = [...card(fixture.nativeElement, 'Aparência')!.querySelectorAll<HTMLButtonElement>('.opcao')];
    expect(opcoes[0].getAttribute('aria-pressed')).toBe('true');
    opcoes[1].click();
    fixture.detectChanges();
    expect(lerTema()).toBe('claro');
    expect(escolherTema).toHaveBeenCalledWith('claro');
    expect(opcoes[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('lembrete de pesagem: ligar salva 7 dias, a frequência muda na hora e desligar salva null', () => {
    const { fixture } = abrir();
    const notificacoes = card(fixture.nativeElement, 'Notificações')!;
    const interruptor = notificacoes.querySelector<HTMLInputElement>('input[role=switch]')!;
    const frequencias = () => [...notificacoes.querySelectorAll<HTMLButtonElement>('.frequencias button')];
    expect(interruptor.checked).toBe(false);
    expect(frequencias()).toEqual([]);

    interruptor.click();
    fixture.detectChanges();
    expect(atualizar).toHaveBeenLastCalledWith({ nome: 'Ana', lembretePesoDias: 7 });
    frequencias()[1].click();
    fixture.detectChanges();
    expect(atualizar).toHaveBeenLastCalledWith({ nome: 'Ana', lembretePesoDias: 15 });
    expect(frequencias()[1].getAttribute('aria-pressed')).toBe('true');
    interruptor.click();
    expect(atualizar).toHaveBeenLastCalledWith({ nome: 'Ana', lembretePesoDias: null });
  });

  it('reportar só aparece com o feedback ativo e abre /feedback', () => {
    let el = abrir().fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Reportar bug');
    TestBed.resetTestingModule();
    el = abrir({ feedbackAtivo: true }).fixture.nativeElement;
    [...el.querySelectorAll<HTMLButtonElement>('.acao')].find(b => b.textContent!.includes('Reportar bug'))!.click();
    expect(navigate).toHaveBeenCalledWith(['/feedback'], { state: { tela: null } });
  });

  it('rever tutorial zera os vistos e vai para a Hoje', () => {
    const el = abrir().fixture.nativeElement as HTMLElement;
    marcarVisto('hoje');
    [...el.querySelectorAll<HTMLButtonElement>('.acao')].find(b => b.textContent!.includes('Rever tutorial'))!.click();
    expect(tutoriaisVistos().size).toBe(0);
    expect(navigate).toHaveBeenCalledWith(['/hoje']);
  });

  it('voltar leva ao Perfil', () => {
    const { tela } = abrir();
    tela.voltar();
    expect(navigate).toHaveBeenCalledWith(['/perfil']);
  });
});
