import Image from 'next/image';
import { Building2, GraduationCap, Radio, Video } from 'lucide-react';
import { clients, partners, sampleCustomerContent } from '@/lib/constants/company';

export function CompanyNetwork() {
  return (
    <div className="container space-y-12 pb-16 sm:pb-20">
      <section aria-labelledby="clients-heading">
        <h3 id="clients-heading" className="text-2xl font-bold">
          Our Clients
        </h3>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Supporting broadcast, education, enterprise and live production workflows.
        </p>
        {sampleCustomerContent && (
          <p className="mt-3 text-sm text-muted-foreground">
            Sample client profiles for illustration. These fictional names do not represent actual
            client relationships.
          </p>
        )}
        {clients.length ? (
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {clients.map((client) => (
              <li
                key={client.name}
                className="flex min-h-32 items-center justify-center rounded-2xl border p-6 text-center font-semibold"
              >
                <div>
                  {client.logo ? (
                    <Image
                      src={client.logo}
                      width={140}
                      height={60}
                      alt=""
                      className="mx-auto mb-3 h-14 object-contain"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-accent text-xl font-bold tracking-wider text-primary"
                    >
                      {client.initials}
                    </span>
                  )}
                  {client.url ? (
                    <a
                      href={client.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary"
                    >
                      {client.name}
                    </a>
                  ) : (
                    <p>{client.name}</p>
                  )}
                  <p className="mt-2 text-sm font-normal text-muted-foreground">{client.sector}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                [Radio, 'Broadcast & media'],
                [GraduationCap, 'Education'],
                [Building2, 'Enterprise'],
                [Video, 'Live production'],
              ].map(([Icon, label]) => {
                const SectorIcon = Icon as typeof Radio;
                return (
                  <div key={String(label)} className="rounded-2xl border bg-surface p-6">
                    <SectorIcon className="mb-4 size-7 text-primary" aria-hidden="true" />
                    <p className="font-semibold">{String(label)}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Contact our team to discuss client references and projects.
            </p>
          </>
        )}
      </section>
      <section aria-labelledby="partners-heading">
        <h3 id="partners-heading" className="text-2xl font-bold">
          Our Partners
        </h3>
        <p className="mt-3 text-muted-foreground">
          Technology relationships that support complete broadcast solutions.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {partners.map((partner) => (
            <li key={partner.name}>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-full min-h-36 flex-col justify-center rounded-2xl border bg-background p-6 text-center transition hover:border-primary/50 hover:bg-accent"
              >
                <span className="text-lg font-bold tracking-tight text-secondary">
                  {partner.name}
                </span>
                <span className="mt-2 text-sm text-muted-foreground">{partner.detail}</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
