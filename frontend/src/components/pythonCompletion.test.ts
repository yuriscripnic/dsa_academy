import {
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { python } from "@codemirror/lang-python";
import { describe, expect, test } from "vitest";

import {
  attributesFor,
  inferReceiverType,
  pythonCompletions,
} from "./pythonCompletion";

async function complete(doc: string, pos = doc.length, explicit = true) {
  const state = EditorState.create({ doc, extensions: [python()] });
  return (await pythonCompletions(
    new CompletionContext(state, pos, explicit),
  )) as CompletionResult | null;
}

function labels(result: CompletionResult | null): string[] {
  return result?.options.map((option) => option.label) ?? [];
}

describe("inferReceiverType", () => {
  test("infers literals", () => {
    expect(inferReceiverType('"abc".', 5)).toBe("str");
    expect(inferReceiverType("[1, 2].", 6)).toBe("list");
    expect(inferReceiverType('{"a": 1}.', 8)).toBe("dict");
    expect(inferReceiverType("{1, 2}.", 6)).toBe("set");
    expect(inferReceiverType("(1, 2).", 6)).toBe("tuple");
  });

  test("infers string prefixes and call forms", () => {
    expect(inferReceiverType('r"abc".', 6)).toBe("str");
    expect(inferReceiverType("list(range(3)).", 14)).toBe("list");
    expect(inferReceiverType("dict().", 6)).toBe("dict");
  });

  test("uses the latest annotation before the dot", () => {
    const doc = "items: list[int] = []\nitems.";
    expect(inferReceiverType(doc, doc.length - 1)).toBe("list");
  });

  test("falls back to the latest simple assignment", () => {
    const doc = "items = [1, 2]\nitems.";
    expect(inferReceiverType(doc, doc.length - 1)).toBe("list");
  });

  test("the latest assignment wins", () => {
    const doc = 'value = []\nvalue = {"a": 1}\nvalue.';
    expect(inferReceiverType(doc, doc.length - 1)).toBe("dict");
  });

  test("returns null when the receiver is unknown", () => {
    expect(inferReceiverType("mystery.", 7)).toBeNull();
    expect(inferReceiverType("items.", 5)).toBeNull();
  });
});

describe("attributesFor", () => {
  test("each type gets its own methods and detail", () => {
    const listLabels = attributesFor("list").map((option) => option.label);
    expect(listLabels).toContain("append");
    expect(listLabels).not.toContain("get");
    expect(attributesFor("list")[0].detail).toBe("list");
    expect(attributesFor("dict").map((option) => option.label)).toContain("get");
  });
});

describe("pythonCompletions", () => {
  test("suggests a name bound by with ... as", async () => {
    const doc = "with open('x') as handle:\n    pass\nhand";
    expect(labels(await complete(doc))).toContain("handle");
  });

  test("suggests a name bound by except ... as", async () => {
    const doc = "try:\n    pass\nexcept ValueError as err:\n    pass\ner";
    expect(labels(await complete(doc))).toContain("err");
  });

  test("offers attributes after an annotated list", async () => {
    const doc = "items: list[int] = []\nitems.";
    const result = labels(await complete(doc));
    expect(result).toContain("append");
    expect(result).not.toContain("get");
  });

  test("offers attributes after literals", async () => {
    expect(labels(await complete('"abc".'))).toContain("upper");
    expect(labels(await complete('{"a": 1}.'))).toContain("get");
    expect(labels(await complete("{1, 2}."))).toContain("add");
  });

  test("offers no attributes for an unknown receiver", async () => {
    expect(await complete("mystery.")).toBeNull();
  });

  test("deduplicates labels across sources", async () => {
    const result = labels(await complete("value = 1\nvalue = 2\nval"));
    expect(result.filter((label) => label === "value")).toHaveLength(1);
  });

  test("returns nothing inside strings and comments", async () => {
    const stringDoc = 'text = "hello wo"';
    expect(await complete(stringDoc, stringDoc.length - 2)).toBeNull();
    const triple = 'text = """hello\nwo"""';
    expect(await complete(triple, triple.indexOf("wo") + 1)).toBeNull();
    const comment = "# hello wor";
    expect(await complete(comment, comment.length)).toBeNull();
  });

  test("caps the merged list at 200 unique labels", async () => {
    const doc = Array.from(
      { length: 250 },
      (_, index) => `v${index} = ${index}`,
    ).join("\n");
    const result = labels(await complete(`${doc}\nv`));
    expect(result.length).toBeLessThanOrEqual(200);
    expect(new Set(result).size).toBe(result.length);
  });
});
