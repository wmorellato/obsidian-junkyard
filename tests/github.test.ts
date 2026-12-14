import { describe, expect, it } from "vitest";
import { GitHubIssues, issueToFields, parseIssueUrl, type HttpGet } from "../src/infra/github";

describe("parseIssueUrl", () => {
  it.each([
    ["https://github.com/octo/hello-world/issues/12", { owner: "octo", repo: "hello-world", number: 12 }],
    ["github.com/octo/hello.world/issues/3#issuecomment-1", { owner: "octo", repo: "hello.world", number: 3 }],
    ["https://www.github.com/o/r/pull/9?x=1", { owner: "o", repo: "r", number: 9 }],
    ["  o/r#44 ", { owner: "o", repo: "r", number: 44 }],
  ])("reads %s", (text, ref) => expect(parseIssueUrl(text)).toEqual(ref));

  it.each(["", "https://gitlab.com/o/r/issues/1", "https://github.com/o/r", "o/r#x", "https://github.com/o/r/issues/12abc"])(
    "rejects %s",
    (text) => expect(parseIssueUrl(text)).toBeNull(),
  );
});

describe("issueToFields", () => {
  const ref = { owner: "o", repo: "r", number: 1 };
  it("maps title, body and labels", () => {
    const f = issueToFields(
      { title: " Fix it ", body: "Line\r\nTwo\n", html_url: "https://github.com/o/r/issues/1", labels: [{ name: "Good First Issue" }, "Bug", { name: "bug" }] },
      ref,
    );
    expect(f).toEqual({ title: "Fix it", description: "Line\nTwo", tags: ["good-first-issue", "bug"], url: "https://github.com/o/r/issues/1" });
  });
  it("copes with a null body and missing fields", () => {
    expect(issueToFields({ body: null }, ref)).toEqual({ title: "", description: "", tags: [], url: "https://github.com/o/r/issues/1" });
  });
});

describe("GitHubIssues", () => {
  const reply = (status: number, json: unknown = {}) => {
    const calls: Parameters<HttpGet>[0][] = [];
    const get: HttpGet = async (req) => (calls.push(req), { status, json });
    return { get, calls };
  };

  it("calls the API, with the token when set", async () => {
    const { get, calls } = reply(200, { title: "T", body: "B", labels: [] });
    const f = await new GitHubIssues(get, () => "tok").fetch("o/r#5");
    expect(calls[0]!.url).toBe("https://api.github.com/repos/o/r/issues/5");
    expect(calls[0]!.headers.Authorization).toBe("Bearer tok");
    expect(f.title).toBe("T");
  });

  it("sends no Authorization header without a token", async () => {
    const { get, calls } = reply(200, {});
    await new GitHubIssues(get, () => " ").fetch("o/r#5");
    expect(calls[0]!.headers).not.toHaveProperty("Authorization");
  });

  it("explains failures", async () => {
    await expect(new GitHubIssues(reply(404).get, () => "").fetch("o/r#1")).rejects.toThrow(/private repository/);
    await expect(new GitHubIssues(reply(403).get, () => "").fetch("o/r#1")).rejects.toThrow(/rate limit/);
    await expect(new GitHubIssues(reply(401).get, () => "t").fetch("o/r#1")).rejects.toThrow(/token/);
    await expect(new GitHubIssues(reply(200).get, () => "").fetch("nope")).rejects.toThrow(/isn't a GitHub issue link/);
  });
});
