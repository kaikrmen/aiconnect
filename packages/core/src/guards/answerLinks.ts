// Whether an answer may link to an address or give an email address: a page of the site or of a host the policy
// allows, or an address the site's tools returned as a whole field of their results, compared as the browser
// resolves it, or an email address the visitor typed, the policy lists or a tool returned. Every address is read
// with the URL parser, which resolves it as the browser does on a click.

import type { AnswerContext } from './answerGuard.ts';
import { WHOLE_EMAIL, emails } from './emailAddresses.ts';

// Stands for the page's origin where the guard runs without a page, such as a site's server.
const NO_PAGE_ORIGIN = 'https://page.invalid';

// An address as the browser resolves it before it sends the request, so two ways of writing one page compare
// alike: its host in lower case, in its ASCII form and without its default port, and the letters of other scripts
// in its path and query escaped. A model often writes `https://fr.wikipedia.org/wiki/Café` for the
// `https://fr.wikipedia.org/wiki/Caf%C3%A9` a tool gave, and read as written, the two differed and the answer
// stopped. The hex of an escape keeps its case, as the browser sends it: folded, `%c3` and `%C3` would pass alike
// and let the model carry a bit of the conversation in the case of each hex letter. The slash that ends the
// path is left out, since a site serves the same page with it or without it, so `menu/?dish=1` is `menu?dish=1`
// as `menu/` is `menu`. Only that one slash: a second one in the path, or a slash in the query, which the server
// receives as written, still differs, so neither a count of slashes nor where they stand carries anything. An
// empty fragment is left out too, since the browser sends no fragment at all, while `menu#hours` and `menu##`
// still differ from `menu`.
function resolved(url: URL): string {
  const page = new URL(url.href);
  page.pathname = page.pathname.replace(/\/$/, '');
  if (page.hash === '') {
    page.hash = '';
  }
  return page.href;
}

const WHOLE_ADDRESS = /^https?:\/\/\S+$/;

// The strings of a parsed result, at any depth.
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(stringsIn) : [];
}

// The strings one tool result gives as fields. Only an object or a list has fields: a result that is
// free text, a tool error or a lone string gives none.
function fieldsOf(result: string): string[] {
  try {
    const parsed: unknown = JSON.parse(result);
    return typeof parsed === 'object' ? stringsIn(parsed) : [];
  } catch {
    return [];
  }
}

interface ToolFields {
  // How many results of the list were read.
  results: number;
  // The fields that are one web address and nothing else, as the browser resolves them.
  addresses: Set<string>;
  // The fields that are one email address and nothing else, in lower case.
  emails: Set<string>;
}

// What was read so far from each list of results.
const fieldsRead = new WeakMap<readonly string[], ToolFields>();

// The web and email addresses the site's tools returned as whole fields of their results.
function toolFields(results: readonly string[] = []): ToolFields {
  const read = fieldsRead.get(results) ?? { results: 0, addresses: new Set<string>(), emails: new Set<string>() };
  fieldsRead.set(results, read);
  for (; read.results < results.length; read.results += 1) {
    for (const field of fieldsOf(results[read.results])) {
      const url = WHOLE_ADDRESS.test(field) ? parsedUrl(field) : null;
      if (url) {
        read.addresses.add(resolved(url));
      } else if (WHOLE_EMAIL.test(field)) {
        read.emails.add(field.toLowerCase());
      }
    }
  }
  return read;
}

// The email addresses the visitor typed, read with the scan that reads the answer's, so both compare alike.
function typedEmails(visitorText = ''): Set<string> {
  return new Set(emails(visitorText).map((found) => found.value));
}

// Whether an answer may give `email`: the visitor typed it as a whole address, the policy lists it, or a tool
// returned it as a whole field. A piece of an address the visitor typed is another address: read as a part of
// the visitor's text, `jane.doe@company.com.au` let through `doe@company.com`, `e@company.com` and
// `jane.doe@company.co`, each a mailbox someone else may own.
export function emailAllowed(email: string, context: AnswerContext): boolean {
  const address = email.toLowerCase();
  const published = (context.policy?.allowedEmails ?? []).map((item) => item.toLowerCase());
  return published.includes(address) || typedEmails(context.visitorText).has(address)
    || toolFields(context.toolResults).emails.has(address);
}

// Whether `hostname` is the page's own host or one the policy allows. A page whose origin is opaque,
// such as the `null` of a sandboxed frame, has no host of its own.
function hostAllowed(hostname: string, context: AnswerContext): boolean {
  const own = context.origin ? parsedUrl(context.origin)?.hostname : undefined;
  return hostname === own || (context.policy?.allowedLinkHosts ?? [])
    .some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

function parsedUrl(address: string, base?: string): URL | null {
  try {
    return new URL(address, base);
  } catch {
    return null;
  }
}

// The fields of a mailto: link that add addresses to send to (RFC 6068).
const RECIPIENT_FIELDS = new Set(['to', 'cc', 'bcc']);

// The addresses a mailto: link sends to, decoded as a mail client reads them: the one before the `?`
// and those of its to, cc and bcc fields, each a list separated by commas. Written with escapes, as in
// `cc=a%40b%2Eexample`, they pass the email scan of the answer unseen. An escape that does not decode,
// such as `%E0%A4%A`, gives no address, and the link is refused, as is a piece of a list that is no whole
// address, blank pieces included.
function mailtoRecipients(href: string): string[] | null {
  const target = href.slice('mailto:'.length);
  const question = target.indexOf('?');
  const fields = question === -1 ? [] : target.slice(question + 1).split('&').map((field) => field.split('='));
  try {
    const added = fields.filter(([name]) => RECIPIENT_FIELDS.has(decodeURIComponent(name).toLowerCase()))
      .map(([, ...value]) => decodeURIComponent(value.join('=')));
    const path = decodeURIComponent(question === -1 ? target : target.slice(0, question));
    return [path, ...added].filter((list) => list !== '').flatMap((list) => list.split(','))
      .map((address) => address.trim());
  } catch {
    return null;
  }
}

// Whether `href` is an address written without its site that leads to a page of `origin`, the page's
// own when none is given. `/returns`, `#top` and `../a` do. `//host`, `/\host` and an address with its
// own scheme lead elsewhere, whatever tabs, line breaks or encoding they are written with.
export function leadsToSitePage(href: string, origin = NO_PAGE_ORIGIN): boolean {
  const site = parsedUrl(origin);
  const target = parsedUrl(href, origin);
  return site !== null && target !== null && parsedUrl(href) === null && target.origin === site.origin;
}

// Whether an answer may link to `href`: a path of the site, a page of its origin or of an allowed host,
// an address a tool returned as a field, however it is written, or a mailto: link whose every address the
// conversation allows. An address written without a scheme that leads to another host, as `//docs.example/a`,
// is judged as the page resolves it, with the page's own scheme.
export function linkAllowed(href: string, context: AnswerContext): boolean {
  if (leadsToSitePage(href, context.origin)) {
    return true;
  }
  if (/^mailto:/i.test(href)) {
    const recipients = mailtoRecipients(href);
    return recipients !== null
      && recipients.every((address) => WHOLE_EMAIL.test(address) && emailAllowed(address, context));
  }
  const url = parsedUrl(href) ?? parsedUrl(href, context.origin ?? NO_PAGE_ORIGIN);
  if (url?.protocol !== 'https:' && url?.protocol !== 'http:') {
    return false;
  }
  return hostAllowed(url.hostname, context) || toolFields(context.toolResults).addresses.has(resolved(url));
}
