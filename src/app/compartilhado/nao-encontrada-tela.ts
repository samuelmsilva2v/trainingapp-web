import { Component } from '@angular/core';
import { Falha } from '../core/api/falha';
import { EstadoErro } from './estado-erro';

/** Rota inexistente (dentro da casca, com as abas). */
@Component({
  selector: 'app-nao-encontrada-tela',
  imports: [EstadoErro],
  template: `<app-estado-erro [falha]="falha" />`,
})
export class NaoEncontradaTela {
  protected readonly falha: Falha = { tipo: 'nao-encontrada', codigo: null };
}
