import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TutorialGuia } from './compartilhado/tutorial';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TutorialGuia],
  template: `
    <router-outlet />
    <app-tutorial />
  `,
})
export class App {}
