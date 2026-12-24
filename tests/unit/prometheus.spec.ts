import { expect, test } from "@playwright/test";
import {
  histogramQuantile,
  parseExposition,
  rate,
  sum,
} from "../../packages/console/src/lib/prometheus";

const scrape = (seconds: number, text: string) => ({
  at: seconds * 1000,
  samples: parseExposition(text),
});

test("the exposition is parsed, escapes and comments included", () => {
  const samples = parseExposition(
    '# HELP hits Hits\nhits{path="/a",note="say \\"hi\\""} 3\nup 1\nbroken\n',
  );
  expect(samples).toEqual([
    { name: "hits", labels: { path: "/a", note: 'say "hi"' }, value: 3 },
    { name: "up", labels: {}, value: 1 },
  ]);
  expect(sum(samples, "hits")).toBe(3);
});

test("a rate counts a series that started again from zero", () => {
  const before = scrape(0, 'hits{path="/a"} 100\nhits{path="/b"} 50\n');
  const after = scrape(10, 'hits{path="/a"} 120\nhits{path="/b"} 10\n');
  expect(rate(before, after, "hits")).toBe(3);
  // A series that is gone adds nothing, nor does it hide the others.
  expect(rate(before, scrape(10, 'hits{path="/a"} 120\n'), "hits")).toBe(2);
});

test("a quantile says when only its upper bound is known", () => {
  const text = (low: number) =>
    `t_bucket{le="0.005"} ${low}\nt_bucket{le="0.05"} 100\nt_bucket{le="+Inf"} 100\n`;
  expect(histogramQuantile(0.95, parseExposition(text(99)), "t")).toEqual({
    value: 0.005,
    below: true,
  });
  const half = histogramQuantile(0.75, parseExposition(text(50)), "t")!;
  expect(half.below).toBe(false);
  expect(half.value).toBeCloseTo(0.0275);
  expect(histogramQuantile(0.95, [], "t")).toBeNull();
});
