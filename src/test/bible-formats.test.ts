import { describe, expect, it } from "vitest";
import { parseBibleFile } from "@/lib/bible-import";

describe("bible file formats", () => {
  it("reads tab-separated files with numeric book ids", () => {
    const r = parseBibleFile("b.tsv", "b\tc\tv\tt\n43\t3\t16\tFor God so loved");
    expect(r[0]).toMatchObject({ book: "John", chapter: 3, verse: 16, book_order: 43 });
  });
  it("reads plain text lines", () => {
    expect(parseBibleFile("b.txt", "Genesis 1:1 In the beginning\n1 John 1:1 That which was")[1]?.book).toBe("1 John");
  });
  it("reads Zefania XML", () => {
    const r = parseBibleFile("b.xml", '<XMLBIBLE><BIBLEBOOK bnumber="1" bname="Genesis"><CHAPTER cnumber="1"><VERS vnumber="2">And the earth</VERS></CHAPTER></BIBLEBOOK></XMLBIBLE>');
    expect(r[0]).toMatchObject({ book: "Genesis", chapter: 1, verse: 2, text: "And the earth" });
  });
  it("reads OSIS XML", () => {
    expect(parseBibleFile("b.xml", '<osis><verse osisID="Rev.22.21">The grace</verse></osis>')[0]?.book).toBe("Revelation");
  });
  it("reads nested JSON by book and chapter", () => {
    const r = parseBibleFile("b.json", JSON.stringify([{ name: "Psalms", chapters: [["Blessed is the man"]] }]));
    expect(r[0]).toMatchObject({ book: "Psalms", chapter: 1, verse: 1 });
  });
});
describe("book name variants", () => {
  it("files that say Psalm keep Psalms in Bible order", () => {
    expect(parseBibleFile("b.csv", "book,chapter,verse,text\nPsalm,23,1,The Lord is my shepherd")[0]).toMatchObject({ book: "Psalms", book_order: 19 });
  });
});
