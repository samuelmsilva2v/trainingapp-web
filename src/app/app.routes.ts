import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth/auth-store';
import { Casca } from './layout/casca';
import type { PlanoEditorTela } from './planos/plano-editor/plano-editor-tela';

const auth = () => import('./auth/auth-tela').then(m => m.AuthTela);
const documento = () => import('./compartilhado/documento-legal-tela').then(m => m.DocumentoLegalTela);

export const routes: Routes = [
  // Públicas: o login e os links que chegam por e-mail.
  { path: 'entrar', loadComponent: auth, data: { modo: 'entrar' } },
  { path: 'cadastrar', loadComponent: auth, data: { modo: 'cadastrar' } },
  { path: 'esqueci-senha', loadComponent: auth, data: { modo: 'esqueci' } },
  { path: 'redefinir-senha', loadComponent: auth, data: { modo: 'redefinir' } },
  { path: 'confirmar-email', loadComponent: auth, data: { modo: 'confirmar' } },
  // Públicas também: a Play Store pede um link aberto para a política de privacidade.
  { path: 'termos', loadComponent: documento, data: { tipo: 'termos' } },
  { path: 'privacidade', loadComponent: documento, data: { tipo: 'privacidade' } },
  {
    path: '',
    canActivate: [autenticadoGuard],
    children: [
      // Telas cheias antes da casca: o '**' da casca pegaria qualquer caminho.
      {
        path: 'treino',
        loadComponent: () => import('./treino/treino-tela').then(m => m.TreinoTela),
      },
      {
        path: 'feedback',
        loadComponent: () => import('./feedback/feedback-tela').then(m => m.FeedbackTela),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./configuracoes/configuracoes-tela').then(m => m.ConfiguracoesTela),
      },
      {
        path: 'configuracoes/conta',
        loadComponent: () => import('./configuracoes/conta/conta-tela').then(m => m.ContaTela),
      },
      {
        path: 'compartilhado/:token',
        loadComponent: () => import('./planos/compartilhado/plano-compartilhado-tela').then(m => m.PlanoCompartilhadoTela),
      },
      {
        path: 'planos/novo',
        loadComponent: () => import('./planos/plano-editor/plano-editor-tela').then(m => m.PlanoEditorTela),
        canDeactivate: [(editor: PlanoEditorTela) => editor.podeSair()],
      },
      {
        path: 'planos/:id',
        loadComponent: () => import('./planos/plano-editor/plano-editor-tela').then(m => m.PlanoEditorTela),
        canDeactivate: [(editor: PlanoEditorTela) => editor.podeSair()],
      },
      {
        path: '',
        component: Casca,
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'hoje' },
          {
            path: 'hoje',
            loadComponent: () => import('./hoje/hoje-tela').then(m => m.HojeTela),
          },
          {
            path: 'planos',
            loadComponent: () => import('./planos/lista/planos-tela').then(m => m.PlanosTela),
          },
          {
            path: 'historico',
            loadComponent: () => import('./historico/historico-tela').then(m => m.HistoricoTela),
          },
          {
            path: 'perfil',
            loadComponent: () => import('./perfil/perfil-tela').then(m => m.PerfilTela),
          },
          // Rota inexistente: "Página não encontrada" com as abas (sem login, o guard manda para o login).
          {
            path: '**',
            loadComponent: () => import('./compartilhado/nao-encontrada-tela').then(m => m.NaoEncontradaTela),
          },
        ],
      },
    ],
  },
];
