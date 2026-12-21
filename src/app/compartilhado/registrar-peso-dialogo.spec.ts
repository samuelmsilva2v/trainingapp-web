import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PesoApi } from '../core/api/api';
import { RegistrarPesoDialogo } from './registrar-peso-dialogo';

describe('RegistrarPeso', () => {
  function abrir() {
    const api = { registrar: vi.fn(() => of({ data: '2026-12-16', pesoKg: 80 })) };
    TestBed.configureTestingModule({
      providers: [
        { provide: PesoApi, useValue: api },
        { provide: MAT_DIALOG_DATA, useValue: { pesos: [] } },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(RegistrarPesoDialogo);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const campo = tela.querySelector<HTMLInputElement>('input[inputmode=decimal]')!;
    const digitar = (valor: string) => {
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const aviso = () => campo.closest('label')!.querySelector('[role=alert]')?.textContent ?? '';
    return { fixture, tela, campo, digitar, aviso, api };
  }

  it('peso fora da faixa diz o motivo embaixo do campo ao sair dele, sem desabilitar o Salvar', () => {
    const { fixture, tela, campo, digitar, aviso, api } = abrir();
    digitar('999');
    expect(aviso()).toBe('');

    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(aviso()).toContain('Peso entre 20 e 400 kg');

    const salvar = [...tela.querySelectorAll('button')].find(b => b.textContent!.includes('Salvar'))!;
    expect(salvar.disabled).toBe(false);
    salvar.click();
    expect(api.registrar).not.toHaveBeenCalled();

    digitar('80,5');
    expect(aviso()).toBe('');
    salvar.click();
    expect(api.registrar).toHaveBeenCalledWith(expect.any(String), 80.5);
  });

  it('salvar vazio pede o peso', () => {
    const { fixture, tela, aviso } = abrir();
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(aviso()).toContain('Informe o peso.');
  });
});
