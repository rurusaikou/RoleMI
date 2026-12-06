import test from "node:test";
import assert from "node:assert/strict";
import { textContentToLines } from "../src/features/resume/pdf.js";
import { resumeTextLength } from "../src/shared/context/resume-text.js";

const item = (str, x, width, y = 100, fontSize = 10) => ({ str, width, height: fontSize, transform: [fontSize, 0, 0, fontSize, x, y] });

test("PDF 相邻汉字文本块不再被人为插入空格", () => {
  assert.deepEqual(textContentToLines([
    item("简", 0, 10), item("历", 10, 10), item("内", 20, 10), item("容", 30, 10)
  ]), ["简历内容"]);
});

test("PDF 按坐标保留真实词间距和列间距", () => {
  assert.deepEqual(textContentToLines([
    item("系统工程师", 0, 50), item("2024.10", 54, 36), item("至今", 112, 20)
  ]), ["系统工程师 2024.10 ｜ 至今"]);
});

test("简历有效字数忽略布局空白、换行和列分隔符", () => {
  assert.equal(resumeTextLength("简 历\n内 ｜ 容"), 4);
  assert.equal(resumeTextLength("Java · SQL 2024.10"), 15);
});
