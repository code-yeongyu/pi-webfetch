import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	closeSync,
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Exercise the real check/fix commands, without putting invalid TypeScript in the project.
const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "pi-webfetch-lint-"));

function run(script, expected) {
	const path = join(cwd, "output.log");
	const fd = openSync(path, "w");
	try {
		const result = spawnSync("bun", ["run", script], {
			cwd,
			stdio: ["ignore", fd, fd],
			env: { ...process.env, NO_COLOR: "1" },
			timeout: 15000,
		});
		if (result.error) throw result.error;
		const log = readFileSync(path, "utf8");
		assert.equal(result.status, expected, log);
		return log;
	} finally {
		closeSync(fd);
	}
}

try {
	for (const file of [".oxlintrc.json", ".oxfmtrc.json"]) copyFileSync(file, join(cwd, file));
	writeFileSync(
		join(cwd, "package.json"),
		JSON.stringify({ scripts: { lint: scripts.lint, "lint:fix": scripts["lint:fix"] } }),
	);
	for (const dir of ["src/dist", "test", "test/node_modules"]) mkdirSync(join(cwd, dir), { recursive: true });
	for (const file of ["src/dist/generated.ts", "test/node_modules/vendor.ts", "src/ignored.js"]) {
		writeFileSync(join(cwd, file), "debugger");
	}

	const source = join(cwd, "src/probe.ts");
	const test = join(cwd, "test/probe.test.ts");
	const cases = [
		// Biome's four explicit errors: useConst, noExplicitAny, noNonNullAssertion, useImportType.
		["eslint(prefer-const)", "export let count = 1;"],
		["typescript(no-explicit-any)", "export type Value = any;"],
		["typescript(no-non-null-assertion)", "export const unwrap = (x?: string) => x!;"],
		["typescript(consistent-type-imports)", 'import { Server } from "node:http"; export type Http = Server;'],
		// Recommended checks beyond Bun's default correctness category, plus typed lint.
		["eslint(eqeqeq)", 'export const loose = (s: string) => s == "";'],
		["eslint(no-var)", "export var old = 1;"],
		["eslint(no-empty)", "export function empty(x: boolean) { if (x) {} }"],
		["eslint(array-callback-return)", "export const mapped = [1].map(() => {});"],
		["eslint(no-fallthrough)", "export function flow(n: number) { switch(n) { case 1: n++; case 2: return n; } }"],
		["eslint(no-self-compare)", "export const compare = (x: number) => x === x;"],
		["eslint(no-unsafe-finally)", "export function unsafe() { try { return 1; } finally { return 2; } }"],
		["eslint(no-dupe-keys)", "export const duplicate = { x: 1, x: 2 };"],
		["eslint(valid-typeof)", 'export const invalid = typeof false === "bool";'],
		["eslint(no-undef)", "export const value = missing;"],
		["eslint(no-use-before-define)", "export const before = after; export const after = 1;"],
		["eslint(no-array-constructor)", "export const list = Array(1, 2, 3);"],
		["eslint(no-regex-spaces)", "export const pattern = /a   b/;"],
		["eslint(no-unused-vars)", "const unused = 0;"],
		["eslint(no-debugger)", "debugger;"],
		["eslint(no-restricted-syntax)", "export enum Color { Red = 1 }"],
		["eslint(no-restricted-syntax)", "export function implicit() { let item; item = 2; return item; }"],
		["eslint(no-restricted-syntax)", "export function assign(a: number) { return Math.abs(a = 4); }"],
		["oxc(approx-constant)", "export const approx = 3.14159265359;"],
		["unicorn(no-array-for-each)", "[1, 2].forEach(x => console.log(x));"],
		["unicorn(prefer-number-properties)", "export const badNumber = isNaN(123);"],
		["typescript(no-wrapper-object-types)", "export type Wrapper = String;"],
		["typescript(ban-ts-comment)", "// @ts-expect-error: intentional fixture\nexport const wrong: number = false;"],
		["typescript(no-floating-promises)", "Promise.resolve(1);"],
	];
	writeFileSync(source, cases.map(([, code]) => code).join("\n"));
	writeFileSync(
		test,
		'import { it, expect } from "vitest";\nit.only("focus", () => expect(1).toBe(1));\nit.skip("disabled", () => expect(2).toBe(2));\n',
	);
	const log = run("lint", 1);
	const rows = log.split("\n");
	let line = 1;
	for (const [rule, code] of cases) {
		const match = rows.some((row) => row.includes(`probe.ts:${line}:`) && row.includes(`[Error/${rule}]`));
		assert.ok(match, `${rule} missing on line ${line}:\n${log}`);
		line += code.split("\n").length;
	}
	for (const rule of ["no-focused-tests", "no-disabled-tests"]) {
		assert.ok(log.includes(`[Error/vitest(${rule})]`), `${rule} missing:\n${log}`);
	}

	// useNodejsImportProtocol and useLiteralKeys were explicitly off. Keep both legal.
	writeFileSync(
		source,
		'import {join} from "path";\nimport {readFile} from "fs";\nexport function key(){return {readFile,join}[\'readFile\']}\n',
	);
	writeFileSync(test, "export const valid = true;\n");
	assert.match(run("lint", 1), /Format issues found/);
	writeFileSync(test, "export let valid = true;\n");
	run("lint:fix", 0);
	run("lint", 0);
	assert.equal(readFileSync(test, "utf8"), "export const valid = true;\n");
	const formatted = readFileSync(source, "utf8");
	assert.match(formatted, /^import \{ readFile \} from "fs";/);
	assert.match(formatted, /\n\treturn .*?\["readFile"\];/);
	console.log(`${cases.length + 2} negative lint fixtures passed; formatting, fixes and scope verified`);
} finally {
	rmSync(cwd, { recursive: true });
}
