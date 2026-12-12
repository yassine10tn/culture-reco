import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Navbar } from './components/navbar/navbar';
import { ToastContainer } from './components/toast-container/toast-container';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, ToastContainer],
  template: `
    <div class="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div class="absolute -top-40 -left-32 h-[28rem] w-[28rem] animate-float rounded-full bg-violet-600/30 blur-3xl"></div>
      <div class="absolute top-1/3 -right-32 h-[30rem] w-[30rem] animate-float-slow rounded-full bg-fuchsia-600/20 blur-3xl"></div>
      <div class="absolute -bottom-40 left-1/3 h-[26rem] w-[26rem] animate-float rounded-full bg-amber-500/10 blur-3xl"></div>
    </div>

    <app-navbar />
    <main class="mx-auto max-w-6xl px-4 pb-16">
      <router-outlet />
    </main>
    <app-toast-container />
  `,
})
export class App {}