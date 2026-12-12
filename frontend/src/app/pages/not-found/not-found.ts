import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="animate-fade-up py-24 text-center">
      <p class="text-gradient animate-float text-8xl font-extrabold sm:text-9xl">404</p>
      <h1 class="mt-4 text-2xl font-bold">Page introuvable</h1>
      <p class="mt-2 text-slate-400">Cette sc&egrave;ne n'existe pas dans notre catalogue.</p>
      <a routerLink="/" class="btn-primary mt-8">Retour &agrave; l'accueil</a>
    </div>
  `,
})
export class NotFound {}