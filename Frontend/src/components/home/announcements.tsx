'use client';

import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

const messages = [
  'Broadcast equipment & complete studio solutions',
  'Smart classrooms · Lecture capture · Video conferencing',
  'Expert guidance, installation & after-sales support',
  'Talk to sales: 9811017755',
];

export function Announcements() {
  const [paused, setPaused] = useState(false);
  return (
    <section aria-label="Announcements" className="bg-secondary text-secondary-foreground">
      <div className="container flex min-h-14 items-center gap-3">
        <span className="hidden shrink-0 border-r border-white/20 pr-5 text-sm font-semibold sm:block">
          EMT Updates
        </span>
        <div className="announcement-window min-w-0 flex-1 overflow-hidden" data-paused={paused}>
          <div className="announcement-track flex w-max">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1 ? true : undefined}
                className="flex shrink-0 items-center"
              >
                {messages.map((message) => (
                  <span
                    key={message}
                    className="flex items-center gap-8 pr-8 text-sm whitespace-nowrap"
                  >
                    {message}
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-teal-300" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-white hover:bg-white/10 hover:text-white"
          aria-label={paused ? 'Play announcements' : 'Pause announcements'}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </Button>
      </div>
    </section>
  );
}
