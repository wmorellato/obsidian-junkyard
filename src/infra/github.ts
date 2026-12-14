import type { IssueFields, IssueSource } from "../app/ports";
import { normalizeTag } from "../domain/task";

/** Reads GitHub issues for the task form. Parsing and mapping are pure, so they are unit-tested. */

export interface IssueRef {
  owner: string;
  repo: string;
  number: number;
}

const NAME = "[A-Za-z0-9_.-]+";
const URL_RE = new RegExp(`^(?:https?://)?(?:www\\.)?github\\.com/(${NAME})/(${NAME})/(?:issues|pull)/(\\d+)(?:[/?#].*)?$`);
const SHORT_RE = new RegExp(`^(${NAME})/(${NAME})#(\\d+)$`);

/** Accepts `https://github.com/owner/repo/issues/12` (or `/pull/12`) and `owner/repo#12`. */
export function parseIssueUrl(text: string): IssueRef | null {
  const s = text.trim();
  const m = URL_RE.exec(s) ?? SHORT_RE.exec(s);
  if (!m) return null;
  return { owner: m[1]!, repo: m[2]!, number: Number(m[3]) };
}

export const issueHtmlUrl = (r: IssueRef) => `https://github.com/${r.owner}/${r.repo}/issues/${r.number}`;

interface IssueJson {
  title?: unknown;
  body?: unknown;
  html_url?: unknown;
  labels?: unknown;
}

/** Title, body as description and labels as Tags. Labels with spaces become hyphenated Tags. */
export function issueToFields(json: IssueJson, ref: IssueRef): IssueFields {
  const labels = Array.isArray(json.labels) ? json.labels : [];
  const tags = labels
    .map((l) => (typeof l === "string" ? l : typeof l === "object" && l && "name" in l ? String(l.name) : ""))
    .map((l) => normalizeTag(l).replace(/\s+/g, "-"))
    .filter(Boolean);
  return {
    title: typeof json.title === "string" ? json.title.trim() : "",
    description: typeof json.body === "string" ? json.body.replace(/\r\n/g, "\n").trim() : "",
    tags: [...new Set(tags)],
    url: typeof json.html_url === "string" ? json.html_url : issueHtmlUrl(ref),
  };
}

/** The part of Obsidian's `requestUrl` this module needs. */
export type HttpGet = (req: {
  url: string;
  method: "GET";
  headers: Record<string, string>;
  throw: false;
}) => Promise<{ status: number; json: unknown }>;

export class GitHubIssues implements IssueSource {
  constructor(
    private readonly get: HttpGet,
    private readonly token: () => string,
  ) {}

  async fetch(link: string): Promise<IssueFields> {
    const ref = parseIssueUrl(link);
    if (!ref) throw new Error("That isn't a GitHub issue link. Use https://github.com/owner/repo/issues/12 or owner/repo#12.");
    const token = this.token().trim();
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    let res: { status: number; json: unknown };
    try {
      res = await this.get({
        url: `https://api.github.com/repos/${ref.owner}/${ref.repo}/issues/${ref.number}`,
        method: "GET",
        headers,
        throw: false,
      });
    } catch {
      throw new Error("Couldn't reach GitHub. Check your connection.");
    }
    if (res.status === 200) return issueToFields(res.json as IssueJson, ref);
    if (res.status === 404)
      throw new Error(token ? "Issue not found, or your token can't see that repository." : "Issue not found. For a private repository, add a GitHub token in settings.");
    if (res.status === 401) throw new Error("GitHub rejected the token. Check it in settings.");
    if (res.status === 403 || res.status === 429)
      throw new Error(token ? "GitHub refused the request (rate limit or token permissions)." : "GitHub rate limit reached. Add a token in settings to raise it.");
    throw new Error(`GitHub answered with status ${res.status}.`);
  }
}
