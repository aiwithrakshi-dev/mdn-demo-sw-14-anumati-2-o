import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { DeveloperCredit } from "@/components/DeveloperCredit";

const LAST_UPDATED = "12 November 2026";
const CONTACT = "hello@anumati.example";

type Section = { id: string; title: string; body: ReactNode };

const prose = "text-[15px] leading-7 text-ink-2";
const heading = "text-[19px] font-semibold leading-7 text-ink";
const list = "mt-3 list-disc space-y-2 pl-5 text-[15px] leading-7 text-ink-2 marker:text-ink-2/50";

/* ------------------------------------------------------------------ privacy */

const PRIVACY_SECTIONS: Section[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p className={prose}>
          Anumati is a building plan pre-check tool for architects, drafters and builders working in
          Karnataka. It compares drawings against jurisdiction rule packs and reports the findings. It
          is not a government service and it does not submit anything to an authority. In this policy,
          &ldquo;we&rdquo; and &ldquo;Anumati&rdquo; refer to the team that runs the application you are
          using.
        </p>
        <p className={`${prose} mt-3`}>It applies to the public pages, the demo workspace and any firm workspace created here.</p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <p className={prose}>We collect only what the pre-check needs to work:</p>
        <ul className={list}>
          <li>
            <strong className="font-medium text-ink">Account details</strong> — your name, email
            address, a hashed password, your theme and unit preference, and your role in each firm.
          </li>
          <li>
            <strong className="font-medium text-ink">Firm details</strong> — the firm name, its
            members and their roles.
          </li>
          <li>
            <strong className="font-medium text-ink">Project data</strong> — plot details, survey and
            khata references, road width, project notes and the rule pack pinned to each project.
          </li>
          <li>
            <strong className="font-medium text-ink">Drawings and documents</strong> — the DXF or PDF
            files you upload, the geometry extracted from them and the checklist documents you attach.
          </li>
          <li>
            <strong className="font-medium text-ink">Check results</strong> — findings, the clause and
            pack version behind each finding, accepted deviations, reports and revisions.
          </li>
          <li>
            <strong className="font-medium text-ink">Activity records</strong> — who uploaded,
            measured, resolved or approved something, and when. This is the audit trail your firm can
            read.
          </li>
          <li>
            <strong className="font-medium text-ink">Technical data</strong> — the session cookie
            described below, plus ordinary server logs. We do not run advertising or cross-site
            tracking scripts.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "demo-data",
    title: "Demo data and sample rule packs",
    body: (
      <>
        <p className={prose}>
          This installation ships with a seeded demo: sample firms in Bengaluru, Mysuru and Hassan,
          sample projects, sample drawings and sample rule packs. Demo accounts use shared, published
          passwords so that anyone can try the product. Treat the demo workspace as public and do not
          upload a real client drawing into it.
        </p>
        <p className={`${prose} mt-3`}>
          Sample rule packs are labelled as samples. Their values are illustrative, so verify them
          against the authority&rsquo;s published bylaws before relying on a result.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and sessions",
    body: (
      <>
        <p className={prose}>
          We use one essential cookie, <code className="font-mono text-[13px] text-ink">an_session</code>,
          to keep you signed in. It is HTTP-only, so scripts on the page cannot read it, and it expires
          after a period of inactivity. When you sign out, the session is deleted on the server and the
          cookie is cleared.
        </p>
        <p className={`${prose} mt-3`}>
          We also store two small preferences in your browser&rsquo;s local storage: the theme you
          chose and the firm you last had selected. We do not use analytics, advertising or
          third-party cookies.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "How we use your information",
    body: (
      <>
        <p className={prose}>Your information is used to:</p>
        <ul className={list}>
          <li>sign you in and apply your role permissions;</li>
          <li>store projects, drawings and measurements so a check can be run and re-run;</li>
          <li>evaluate rule packs and produce findings, reports and revisions;</li>
          <li>diagnose errors and keep the service available and secure.</li>
        </ul>
        <p className={`${prose} mt-3`}>
          We do not sell your data, profile you for advertising, or use your drawings to train models.
          We collect no payment details, because the product takes no payments in this build.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Sharing inside and outside your firm",
    body: (
      <>
        <p className={prose}>
          Within a firm, members see projects according to their role. An owner can manage the team and
          the workspace; an architect can run checks and approve reports; a drafter can upload and
          measure; a reviewer can resolve findings and approve reports.
        </p>
        <p className={`${prose} mt-3`}>
          Outside the firm, you can create a share link for a report. A share link is a long random
          token that shows a read-only view of that report to anyone who holds it. You choose the expiry
          date and you can revoke a link at any time. Share links are the only way data leaves your
          workspace, and they exist because you created them.
        </p>
        <p className={`${prose} mt-3`}>
          We may disclose information if the law requires it. Anumati does not submit plans to any
          government portal.
        </p>
      </>
    ),
  },
  {
    id: "storage-security",
    title: "Where data is stored and how it is protected",
    body: (
      <>
        <p className={prose}>
          Account, project, measurement, finding and activity data are stored in the application
          database. Uploaded drawings and documents are stored in object storage and served to your
          browser through signed, time-limited links.
        </p>
        <p className={`${prose} mt-3`}>
          Every database query is scoped to your organisation on the server, so one firm cannot read
          another&rsquo;s projects even if a request is crafted by hand. Permissions are checked on the
          server for each request. Passwords are hashed, sessions are HTTP-only and expire, and repeated
          failed sign-in attempts lock the account temporarily.
        </p>
        <p className={`${prose} mt-3`}>
          If you believe an account or a share link has been compromised, sign out, revoke the link
          and contact us at{" "}
          <a href={`mailto:${CONTACT}`} className="font-medium text-primary hover:underline">
            {CONTACT}
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "Retention and deletion",
    body: (
      <>
        <p className={prose}>
          Projects, drawings and reports stay in your workspace until you delete them or an owner
          resets the workspace. Deleting a project removes its drawings, findings and reports. Expired
          share links stop working immediately.
        </p>
        <p className={`${prose} mt-3`}>
          To close your account, contact us from the email address on it; some records may remain in
          backups until those are rotated.
        </p>
      </>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices and rights",
    body: (
      <>
        <p className={prose}>
          You can correct your name, email and preferences in settings, leave a firm, or ask us to
          export or delete your personal data. The application respects your reduced-motion setting.
        </p>
        <p className={`${prose} mt-3`}>
          If you are in India, the Digital Personal Data Protection Act, 2023 gives you rights over
          your personal data, including access, correction, erasure and grievance redressal.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p className={prose}>
        Anumati is a professional tool for firms. It is not intended for anyone under 18, and we do
        not knowingly collect personal data from children. If you believe a child has an account,
        contact us and we will remove it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p className={prose}>
        When this policy changes, we update the date at the top of the page and, for material changes,
        tell signed-in users in the application.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p className={prose}>
        Questions about this policy, or a request about your data, can be sent to{" "}
        <a href={`mailto:${CONTACT}`} className="font-medium text-primary hover:underline">
          {CONTACT}
        </a>
        . We aim to reply within five working days.
      </p>
    ),
  },
];

/* -------------------------------------------------------------------- terms */

const TERMS_SECTIONS: Section[] = [
  {
    id: "the-service",
    title: "What Anumati is",
    body: (
      <>
        <p className={prose}>
          Anumati is a pre-check tool. It reads a drawing, measures it, evaluates it against a rule
          pack and reports what it finds. It is a checking aid for professionals, not a sanctioning
          authority, a certifier or a legal adviser.
        </p>
        <p className={`${prose} mt-3`}>
          Anumati does not submit plans to any government portal, does not act on your behalf before
          an authority and cannot approve a plan. The authority&rsquo;s decision is final, and a report
          from Anumati is not evidence that a plan will be approved.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and roles",
    body: (
      <>
        <p className={prose}>
          You need an account to use the workspace. Give accurate details, keep your password private
          and tell us promptly if you think someone else has access. You are responsible for activity
          under your account.
        </p>
        <p className={`${prose} mt-3`}>
          Each firm has an owner who invites members and sets roles: owner, architect, drafter or
          reviewer. Permissions are enforced on the server. If you leave a firm, your access to that
          firm&rsquo;s projects ends, but records you created remain in its audit trail.
        </p>
      </>
    ),
  },
  {
    id: "demo",
    title: "Demo accounts and sample rule packs",
    body: (
      <>
        <p className={prose}>
          The demo workspace uses shared credentials and contains seeded firms, projects and drawings.
          It is public by design. Do not put confidential client material in a demo account.
        </p>
        <p className={`${prose} mt-3`}>
          Rule packs marked as samples are illustrative. They are provided so you can see how a check
          behaves; they are not a statement of the current law. A notified pack is one that an
          administrator has published here, and even then confirm it against the authority&rsquo;s
          published bylaws.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p className={prose}>You agree not to:</p>
        <ul className={list}>
          <li>upload material you do not have the right to use, or that infringes someone else&rsquo;s rights;</li>
          <li>upload malware, or files designed to break or overload the service;</li>
          <li>attempt to access another firm&rsquo;s workspace, probe the API for weaknesses or bypass role checks;</li>
          <li>use the service to misrepresent a pre-check as an approval or a statutory certificate;</li>
          <li>resell, sublicense or white-label the service without written permission.</li>
        </ul>
        <p className={`${prose} mt-3`}>
          We may suspend an account that breaks these rules, and we will tell you why unless the law
          prevents us.
        </p>
      </>
    ),
  },
  {
    id: "your-content",
    title: "Your content and intellectual property",
    body: (
      <>
        <p className={prose}>
          You keep ownership of your drawings, documents, measurements and reports. You give us the
          limited permission we need to store, process and display them so the service can run — for
          example, to parse a DXF, evaluate rules or render a report.
        </p>
        <p className={`${prose} mt-3`}>
          The application itself — its code, rule engine, interface and wording — belongs to Anumati
          and its licensors. Rule pack text quotes or paraphrases public regulations and cites the
          source clause; those texts remain the property of their authors.
        </p>
      </>
    ),
  },
  {
    id: "accuracy",
    title: "Accuracy, tolerance and professional judgement",
    body: (
      <>
        <p className={prose}>
          A check is only as good as the drawing and the measurements behind it. Scale calibration,
          layer mapping, traced geometry and entered values all affect the result. Tolerances are shown
          with each finding so you can see how close a value sits to the limit.
        </p>
        <p className={`${prose} mt-3`}>
          You remain the professional in charge of the submission. Review every finding, correct what
          is wrong, and record any accepted deviation with a note. Do not rely on the tool for
          structural safety, fire safety certification, title verification or any matter outside
          building plan pre-checking.
        </p>
      </>
    ),
  },
  {
    id: "share-links",
    title: "Share links",
    body: (
      <p className={prose}>
        Share links are created by you and are readable by anyone who holds the link until it expires
        or is revoked. Choose an expiry that matches the purpose, revoke links you no longer need, and
        remember that a link sent by email or chat can be forwarded. You are responsible for who you
        send a link to.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes",
    body: (
      <p className={prose}>
        We work to keep the service available, but we do not promise uninterrupted access. Features may
        change, and a rule pack may be superseded by a newer version. When a pack changes, existing
        checks keep the version they were run against, so a re-check is always a deliberate choice.
        We may suspend the service for maintenance or to protect the security of the installation.
      </p>
    ),
  },
  {
    id: "fees",
    title: "Fees",
    body: (
      <p className={prose}>
        This build of Anumati does not take payments. There is no subscription, no card on file and no
        in-app purchase. If paid plans are introduced later, the price will be shown before anything is
        charged, and nothing will be charged without your agreement.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <p className={prose}>
        To the extent the law allows, Anumati is not liable for indirect or consequential loss, lost
        profits, or loss arising from a plan that was refused, delayed or returned. Our total
        liability for any claim is limited to the amount you paid us in the twelve months before the
        claim, which in this build is zero. Nothing in these terms limits liability that cannot be
        limited by law.
      </p>
    ),
  },
  {
    id: "termination",
    title: "Ending your use",
    body: (
      <p className={prose}>
        You can stop using Anumati at any time and ask us to close your account. We may suspend or end
        access if these terms are broken or if the service is discontinued. Before closing an account,
        export the reports you need; after closure, the workspace is removed as described in the
        privacy policy.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law",
    body: (
      <p className={prose}>
        These terms are governed by the laws of India. Disputes are subject to the exclusive
        jurisdiction of the courts at Bengaluru, Karnataka. If any part of these terms is found
        unenforceable, the rest continues to apply.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p className={prose}>
        Questions about these terms can be sent to{" "}
        <a href={`mailto:${CONTACT}`} className="font-medium text-primary hover:underline">
          {CONTACT}
        </a>
        .
      </p>
    ),
  },
];

/* --------------------------------------------------------------------- page */

export default function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const isPrivacy = kind === "privacy";
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;
  const title = isPrivacy ? "Privacy policy" : "Terms of use";
  const summary = isPrivacy
    ? "What the Anumati demo and workspace store, why they store it, and the choices you have. Written in plain English, without the boilerplate."
    : "The rules for using Anumati: what it does, what it does not do, what we expect from you, and the limits of a pre-check.";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SiteHeader anchors={false} className="print:hidden" />

      <main id="main" className="container py-10 lg:py-14">
        <nav aria-label="Breadcrumb" className="mb-6 print:hidden">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1 text-xs text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Home
          </Link>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-16">
          <article aria-labelledby="legal-title" className="min-w-0 max-w-[72ch]">
            <header className="border-b border-line pb-6">
              <div className="label-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-ink-2">
                <span className="inline-block size-1.5 bg-primary" aria-hidden="true" />
                Legal · {isPrivacy ? "Privacy" : "Terms"}
              </div>
              <h1
                id="legal-title"
                className="mt-3 text-[clamp(30px,4vw,38px)] font-bold leading-[1.12] tracking-[-0.025em] text-ink"
              >
                {title}
              </h1>
              <p className="mt-3 text-[15px] leading-7 text-ink-2">{summary}</p>
              <p className="label-mono mt-4 text-[11px] uppercase tracking-[0.1em] text-ink-2">
                Last updated {LAST_UPDATED} · Applies to this Anumati installation
              </p>
            </header>

            <div className="mt-8 space-y-9">
              {sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-24">
                  <h2 className={heading}>{section.title}</h2>
                  <div className="mt-2">{section.body}</div>
                </section>
              ))}
            </div>

            <footer className="mt-12 border-t border-line pt-6 text-sm text-ink-2">
              <p>
                Related:{" "}
                <Link
                  to={isPrivacy ? "/terms" : "/privacy"}
                  className="font-medium text-primary hover:underline"
                >
                  {isPrivacy ? "Terms of use" : "Privacy policy"}
                </Link>
              </p>
              <DeveloperCredit className="mt-3" />
            </footer>
          </article>

          <aside aria-label="On this page" className="hidden lg:block print:hidden">
            <nav className="sticky top-24">
              <h2 className="label-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                On this page
              </h2>
              <ol className="mt-3 space-y-1 border-l border-line">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="flex min-h-9 items-start gap-2 border-l-2 border-transparent py-1 pl-3 text-[13px] leading-5 text-ink-2 transition-colors hover:border-primary hover:text-ink"
                    >
                      <span className="label-mono text-[10px] text-ink-2/70 tnum">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{section.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        </div>
      </main>

      <SiteFooter className="print:hidden" />
    </div>
  );
}
