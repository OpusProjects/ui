import { expect, test } from "@playwright/test";
import {
  commitPage,
  repositoryName,
  repositoryPage,
  withoutCredentials,
} from "../../packages/console/src/lib/git";

test("a git address never shows its credentials", () => {
  const address = "https://robot:s3cret@git.example.net/demo/scripts.git";
  expect(withoutCredentials(address)).toBe(
    "https://git.example.net/demo/scripts.git",
  );
  expect(repositoryName(address)).toBe("git.example.net/demo/scripts");
  expect(repositoryPage(address)).toBe("https://git.example.net/demo/scripts");
});

test("only an address with a web page links to one", () => {
  expect(repositoryPage("git@git.example.net:demo/scripts.git")).toBe(
    "https://git.example.net/demo/scripts",
  );
  expect(repositoryPage("/srv/git/scripts.git")).toBeUndefined();
  expect(commitPage("/srv/git/scripts.git", "4f2a9c1")).toBeUndefined();
  expect(
    commitPage("https://git.example.net/demo/scripts.git", "4f2a9c1"),
  ).toBe("https://git.example.net/demo/scripts/commit/4f2a9c1");
});
